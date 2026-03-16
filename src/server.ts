#!/usr/bin/env bun
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { APP_NAME, APP_VERSION, env } from './config'
import {
  autoLogin,
  isSessionAlive,
  loadSession,
  SessionExpiredError,
} from './lib/em2-client'
import {
  createWeekReport,
  deleteWeekReport,
  getWeekReport,
  getWeekReportRows,
  listWeekReports,
  submitWeekReport,
  updateWeekReport,
} from './lib/week-report'
import type {
  EM2ApiResponse,
  EM2Session,
  WeekReportCreateResponse,
  WeekReportListResponse,
} from './types'

let currentSession: EM2Session | null = loadSession()

async function forceLogin(): Promise<EM2Session> {
  currentSession = null
  const result = await autoLogin(
    env.EM2_BASE_URL,
    env.EM2_USERNAME,
    env.EM2_PASSWORD,
    env.CJY_USER,
    env.CJY_PASS,
    env.CJY_SOFTID,
  )
  if (!result.success || !result.session) {
    throw new Error(result.message)
  }
  currentSession = result.session
  return currentSession
}

function textResult(text: string) {
  return { content: [{ type: 'text' as const, text }] }
}

function errorResult(msg: string) {
  return { content: [{ type: 'text' as const, text: msg }], isError: true }
}

async function withSession<T>(
  fn: (session: EM2Session) => Promise<T>,
): Promise<T | ReturnType<typeof errorResult>> {
  try {
    if (!currentSession?.loggedIn) await forceLogin()
    const session = currentSession
    if (!session) {
      throw new Error('登录状态不可用，请重试')
    }
    try {
      return await fn(session)
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        const freshSession = await forceLogin()
        return await fn(freshSession)
      }
      throw error
    }
  } catch (error) {
    return errorResult(
      `❌ ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}

const server = new McpServer({ name: APP_NAME, version: APP_VERSION })

server.registerTool(
  'em2_login',
  {
    description:
      '登录 EM2 系统。自动处理验证码，无需手动输入。如果已有有效 session 则跳过登录。',
    inputSchema: {},
  },
  async () => {
    try {
      if (currentSession?.loggedIn && (await isSessionAlive(currentSession))) {
        return textResult(`✅ 已登录 EM2（用户: ${currentSession.username}）`)
      }
      const session = await forceLogin()
      return textResult(`✅ 已登录 EM2（用户: ${session.username}）`)
    } catch (error) {
      return errorResult(
        `❌ ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  },
)

server.registerTool(
  'em2_week_report_list',
  {
    description:
      '查询工作周报列表。返回周报摘要（id、标题、周次、日期范围、审核状态、更改日期）。默认返回最近 10 条。',
    inputSchema: {
      page: z.number().int().positive().default(1).describe('页码'),
      limit: z
        .number()
        .int()
        .positive()
        .max(50)
        .default(10)
        .describe('每页条数，默认 10'),
    },
  },
  ({ page, limit }) =>
    withSession(async (session) => {
      const raw = (await listWeekReports(
        session,
        page,
        limit,
      )) as WeekReportListResponse
      const rows = raw.rows.map((r) => ({
        id: r.id,
        title: r.title,
        year: r.year,
        week: r.week,
        startDate: r.startDate,
        endDate: r.endDate,
        audited: (r.auditor as { audited?: boolean } | null)?.audited ?? false,
        submitStatus:
          (r.auditor as { audited?: boolean } | null)?.audited === true
            ? '已审核'
            : '未审核',
        creationDate: r.creationDate,
        modificationDate: r.modificationDate,
      }))
      return textResult(
        JSON.stringify(
          { totalRows: raw.totalRows, page, limit, rows },
          null,
          2,
        ),
      )
    }),
)

server.registerTool(
  'em2_week_report_get',
  {
    description:
      '按 ID 查询周报详情。默认附带分组后的明细条目（thisWeekRows/nextWeekRows），用于核对新增/修改后的实际内容。',
    inputSchema: {
      id: z.string().describe('周报 ID（从 list 接口获取）'),
      includeRows: z
        .boolean()
        .default(true)
        .describe('是否附带周报明细条目，默认 true'),
    },
  },
  ({ id, includeRows }) =>
    withSession(async (session) => {
      const detail = await getWeekReport(session, id)
      const shouldIncludeRows = includeRows !== false
      if (!shouldIncludeRows) {
        return textResult(JSON.stringify(detail, null, 2))
      }

      const rows = await getWeekReportRows(session, id)
      const thisWeekRows = rows
        .filter((row) => row.type === 'this')
        .sort((a, b) => Number(a.dayOfWeek) - Number(b.dayOfWeek))
      const nextWeekRows = rows
        .filter((row) => row.type === 'next')
        .sort((a, b) => Number(a.dayOfWeek) - Number(b.dayOfWeek))
      const payload =
        detail && typeof detail === 'object'
          ? {
              ...(detail as Record<string, unknown>),
              thisWeekRows,
              nextWeekRows,
              rowsCount: {
                thisWeek: thisWeekRows.length,
                nextWeek: nextWeekRows.length,
              },
            }
          : {
              detail,
              thisWeekRows,
              nextWeekRows,
              rowsCount: {
                thisWeek: thisWeekRows.length,
                nextWeek: nextWeekRows.length,
              },
            }

      return textResult(JSON.stringify(payload, null, 2))
    }),
)

const dayScheduleSchema = z
  .record(z.coerce.number().int().min(1).max(7), z.string())
  .optional()
  .describe('每日工作安排，key 为星期几（1=周一 ~ 7=周日），value 为工作内容')

server.registerTool(
  'em2_week_report_create',
  {
    description:
      '新增工作周报。默认当前年份和周次。支持补写近期往期周报（如周一补上周的），但过早的周次会被服务端拒绝。本周完成情况按天填写（1~5 为工作日，6~7 周末可填"周末放假"或留空），下周工作安排可选。默认无状态创建（不带入上周计划），可显式开启带入。',
    inputSchema: {
      year: z.number().int().optional().describe('年份，默认当前年'),
      week: z
        .number()
        .int()
        .min(1)
        .max(53)
        .optional()
        .describe('周次，默认当前周。可指定上周周次来补写'),
      thisWeekSchedules: dayScheduleSchema.describe(
        '本周每日完成情况，key 为 1~7（周一~周日）',
      ),
      nextWeekSchedules: dayScheduleSchema.describe(
        '下周每日工作安排（可选），key 为 1~7（周一~周日）',
      ),
      inheritLastWeekPlan: z
        .boolean()
        .default(false)
        .describe('是否带入上周的下周计划作为本周默认项，默认 false（无状态）'),
      weekSummary: z.string().optional().describe('本周工作总结'),
      projectProgress: z.string().optional().describe('项目进展'),
    },
  },
  (input) =>
    withSession(async (session) => {
      const result = (await createWeekReport(
        session,
        input,
      )) as WeekReportCreateResponse
      if (result.status !== 'success') {
        return errorResult(
          `❌ 创建失败: ${result.errorMessage ?? '未知错误'}。如果是补写往期周报，可能已超过服务端允许的时间窗口，尝试更近的周次。`,
        )
      }
      const m = result.model
      return textResult(`✅ 周报创建成功（id: ${m?.id}, ${m?.title}）`)
    }),
)

server.registerTool(
  'em2_week_report_update',
  {
    description:
      '编辑已有的工作周报（仅限未提交的）。需提供周报 ID（可通过 list 查询获得），只更新传入的字段。注意：传入 thisWeekSchedules 或 nextWeekSchedules 会整体覆盖对应的每日数据。',
    inputSchema: {
      id: z.string().describe('周报 ID（从 list 接口获取）'),
      year: z.number().int().optional().describe('年份'),
      week: z.number().int().min(1).max(53).optional().describe('周次'),
      thisWeekSchedules: dayScheduleSchema.describe(
        '本周每日完成情况（传入则整体覆盖）',
      ),
      nextWeekSchedules: dayScheduleSchema.describe(
        '下周每日工作安排（传入则整体覆盖）',
      ),
      weekSummary: z.string().optional().describe('本周工作总结'),
      projectProgress: z.string().optional().describe('项目进展'),
    },
  },
  ({ id, ...input }) =>
    withSession(async (session) => {
      const existing = (await getWeekReport(session, id)) as {
        model?: {
          title?: string
          auditor?: { audited?: boolean } | null
        }
      }
      const audited = existing.model?.auditor?.audited === true
      if (audited) {
        return errorResult(
          `❌ 更新失败: 周报已提交/已审核，不能编辑（id: ${id}, title: ${existing.model?.title ?? 'unknown'}）`,
        )
      }

      const result = (await updateWeekReport(
        session,
        id,
        input,
      )) as EM2ApiResponse
      if (result.status === 'error') {
        return errorResult(`❌ 更新失败: ${result.errorMessage ?? '未知错误'}`)
      }
      return textResult(`✅ 周报更新成功（id: ${id}）`)
    }),
)

server.registerTool(
  'em2_week_report_delete',
  {
    description:
      '删除工作周报。近期的周报（含已提交的）可以删除，较早的周报可能受服务端限制无法删除。支持批量删除。',
    inputSchema: {
      ids: z.array(z.string()).min(1).describe('要删除的周报 ID 列表'),
    },
  },
  ({ ids }) =>
    withSession(async (session) => {
      const result = (await deleteWeekReport(session, ids)) as EM2ApiResponse
      if (result.status === 'error') {
        return errorResult(`❌ 删除失败: ${result.errorMessage ?? '未知错误'}`)
      }
      return textResult(`✅ 已删除 ${ids.length} 条周报`)
    }),
)

server.registerTool(
  'em2_week_report_submit',
  {
    description:
      '提交/审核工作周报。提交后立即进入已审核状态。近期提交的周报仍可通过删除撤回，但较早的周报提交后可能无法删除。建议确认内容无误后再提交。支持批量提交。',
    inputSchema: {
      ids: z.array(z.string()).min(1).describe('要提交的周报 ID 列表'),
    },
  },
  ({ ids }) =>
    withSession(async (session) => {
      const result = (await submitWeekReport(session, ids)) as EM2ApiResponse
      if (result.status === 'error') {
        return errorResult(`❌ 提交失败: ${result.errorMessage ?? '未知错误'}`)
      }
      return textResult(`✅ 已提交 ${ids.length} 条周报`)
    }),
)

const transport = new StdioServerTransport()
await server.connect(transport)
