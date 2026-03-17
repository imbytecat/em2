import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  createWeekReportEntry,
  deleteWeekReportEntries,
  getWeekReportDetailById,
  listWeekReportSummaries,
  submitWeekReportEntries,
  updateWeekReportEntry,
} from '@/app/operations'
import {
  dayEntrySchema,
  daysInputToWeekReportInput,
} from '@/app/week-report-input'
import {
  jsonTextResult,
  textResult,
  unknownErrorResult,
} from '@/shared/mcp/result'

async function handleToolAction<T>(action: () => Promise<T>) {
  try {
    return await action()
  } catch (error) {
    return unknownErrorResult(error)
  }
}

export function registerWeekReportTools(server: McpServer) {
  server.registerTool(
    'em2.week-report.list',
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
      handleToolAction(async () =>
        jsonTextResult(await listWeekReportSummaries(page, limit)),
      ),
  )

  server.registerTool(
    'em2.week-report.get',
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
      handleToolAction(async () =>
        jsonTextResult(await getWeekReportDetailById(id, includeRows)),
      ),
  )

  server.registerTool(
    'em2.week-report.create',
    {
      description: `新增工作周报。按天填写每日工作安排和完成情况，周一到周日（1~7）均可填写。

调用示例：
{
  "days": {
    "1": {"schedule":"周一安排","execution":"周一完成"},
    "2": {"schedule":"周二安排","execution":"周二完成"},
    "3": {"schedule":"周三安排","execution":"周三完成"},
    "4": {"schedule":"周四安排","execution":"周四完成"},
    "5": {"schedule":"周五安排","execution":"周五完成"}
  }
}`,
      inputSchema: {
        year: z.number().int().optional().describe('年份，默认当前年'),
        week: z
          .number()
          .int()
          .min(1)
          .max(53)
          .optional()
          .describe('周次，默认当前周'),
        days: z
          .record(z.string(), dayEntrySchema)
          .describe(
            '每日工作内容。key 为 "1"~"7"（"1"=周一，"7"=周日），value 为 {schedule, execution}。一周7天均可填写。',
          ),
      },
    },
    (input) =>
      handleToolAction(async () => {
        const result = await createWeekReportEntry(
          daysInputToWeekReportInput(input),
        )
        return textResult(
          `✅ 周报创建成功（id: ${result.model?.id}, ${result.model?.title}）`,
        )
      }),
  )

  server.registerTool(
    'em2.week-report.update',
    {
      description: `编辑已有的工作周报（仅限未提交的）。传入 days 会整体覆盖每日数据，周一到周日（1~7）均可填写。

调用示例：
{
  "id": "报表ID",
  "days": {
    "1": {"schedule":"改后周一安排","execution":"改后周一完成"},
    "2": {"schedule":"改后周二安排","execution":"改后周二完成"}
  }
}`,
      inputSchema: {
        id: z.string().describe('周报 ID（从 list 接口获取）'),
        days: z
          .record(z.string(), dayEntrySchema)
          .optional()
          .describe(
            '每日工作内容（传入则整体覆盖所有天）。key 为 "1"~"7"（"1"=周一，"7"=周日），value 为 {schedule, execution}。',
          ),
      },
    },
    ({ id, days }) =>
      handleToolAction(async () => {
        await updateWeekReportEntry(
          id,
          daysInputToWeekReportInput({ days: days ?? {} }),
        )
        return textResult(`✅ 周报更新成功（id: ${id}）`)
      }),
  )

  server.registerTool(
    'em2.week-report.delete',
    {
      description: '删除工作周报。支持批量删除。',
      inputSchema: {
        ids: z.array(z.string()).min(1).describe('要删除的周报 ID 列表'),
      },
    },
    ({ ids }) =>
      handleToolAction(async () => {
        await deleteWeekReportEntries(ids)
        return textResult(`✅ 已删除 ${ids.length} 条周报`)
      }),
  )

  server.registerTool(
    'em2.week-report.submit',
    {
      description: '提交/审核工作周报。提交后进入已审核状态。支持批量提交。',
      inputSchema: {
        ids: z.array(z.string()).min(1).describe('要提交的周报 ID 列表'),
      },
    },
    ({ ids }) =>
      handleToolAction(async () => {
        await submitWeekReportEntries(ids)
        return textResult(`✅ 已提交 ${ids.length} 条周报`)
      }),
  )
}
