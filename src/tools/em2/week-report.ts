import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { errorResult, textResult } from '@/app/result'
import { withSession } from '@/app/session'
import {
  buildWeekReportDetailPayload,
  buildWeekReportListPayload,
  getWeekReportAuditState,
} from '@/domains/em2/week-report/contracts'
import {
  createWeekReport,
  deleteWeekReport,
  getWeekReport,
  getWeekReportRows,
  listWeekReports,
  submitWeekReport,
  updateWeekReport,
} from '@/domains/em2/week-report/service'

const dayScheduleSchema = z
  .record(z.coerce.number().int().min(1).max(7), z.string())
  .optional()
  .describe('每日工作安排，key 为星期几（1=周一 ~ 7=周日），value 为工作内容')

async function handleToolAction<T>(action: () => Promise<T>) {
  try {
    return await action()
  } catch (error) {
    return errorResult(
      `❌ ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}

export function registerWeekReportTools(server: McpServer) {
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
      handleToolAction(() =>
        withSession(async (session) => {
          const payload = buildWeekReportListPayload(
            await listWeekReports(session, page, limit),
            page,
            limit,
          )
          return textResult(JSON.stringify(payload, null, 2))
        }),
      ),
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
      handleToolAction(() =>
        withSession(async (session) => {
          const detail = await getWeekReport(session, id)
          if (includeRows === false) {
            return textResult(JSON.stringify(detail, null, 2))
          }

          const payload = buildWeekReportDetailPayload(
            detail,
            await getWeekReportRows(session, id),
          )
          return textResult(JSON.stringify(payload, null, 2))
        }),
      ),
  )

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
          .describe(
            '是否带入上周的下周计划作为本周默认项，默认 false（无状态）',
          ),
        weekSummary: z.string().optional().describe('本周工作总结'),
        projectProgress: z.string().optional().describe('项目进展'),
      },
    },
    (input) =>
      handleToolAction(() =>
        withSession(async (session) => {
          const result = await createWeekReport(session, input)
          if (result.status !== 'success') {
            return errorResult(
              `❌ 创建失败: ${result.errorMessage ?? '未知错误'}。如果是补写往期周报，可能已超过服务端允许的时间窗口，尝试更近的周次。`,
            )
          }

          return textResult(
            `✅ 周报创建成功（id: ${result.model?.id}, ${result.model?.title}）`,
          )
        }),
      ),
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
      handleToolAction(() =>
        withSession(async (session) => {
          const auditState = getWeekReportAuditState(
            await getWeekReport(session, id),
          )
          if (auditState.audited) {
            return errorResult(
              `❌ 更新失败: 周报已提交/已审核，不能编辑（id: ${id}, title: ${auditState.title ?? 'unknown'}）`,
            )
          }

          const result = await updateWeekReport(session, id, input)
          if (result.status === 'error') {
            return errorResult(
              `❌ 更新失败: ${result.errorMessage ?? '未知错误'}`,
            )
          }
          return textResult(`✅ 周报更新成功（id: ${id}）`)
        }),
      ),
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
      handleToolAction(() =>
        withSession(async (session) => {
          const result = await deleteWeekReport(session, ids)
          if (result.status === 'error') {
            return errorResult(
              `❌ 删除失败: ${result.errorMessage ?? '未知错误'}`,
            )
          }
          return textResult(`✅ 已删除 ${ids.length} 条周报`)
        }),
      ),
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
      handleToolAction(() =>
        withSession(async (session) => {
          const result = await submitWeekReport(session, ids)
          if (result.status === 'error') {
            return errorResult(
              `❌ 提交失败: ${result.errorMessage ?? '未知错误'}`,
            )
          }
          return textResult(`✅ 已提交 ${ids.length} 条周报`)
        }),
      ),
  )
}
