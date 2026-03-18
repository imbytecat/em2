import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  createWeekReportEntry,
  deleteWeekReportEntries,
  getWeekReportDetail,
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
    'em2_week-report_list',
    {
      description:
        '查询周报列表。返回精简视图：id、标题、周次、日期范围、状态、更新时间。',
      inputSchema: {
        page: z.number().int().positive().default(1).describe('页码'),
        limit: z
          .number()
          .int()
          .positive()
          .max(50)
          .default(10)
          .describe('每页条数'),
      },
    },
    ({ page, limit }) =>
      handleToolAction(async () =>
        jsonTextResult(await listWeekReportSummaries(page, limit)),
      ),
  )

  server.registerTool(
    'em2_week-report_get',
    {
      description:
        '查询周报详情。返回精简视图，包含 days 格式的每日安排/完成情况。传 "latest" 获取最新一条。',
      inputSchema: {
        id: z
          .string()
          .describe('周报 ID（从 list 获取），或 "latest" 获取最近一条'),
      },
    },
    ({ id }) =>
      handleToolAction(async () =>
        jsonTextResult(await getWeekReportDetail(id)),
      ),
  )

  server.registerTool(
    'em2_week-report_create',
    {
      description: `新增工作周报。按天填写每日工作安排和完成情况，周一到周日（1 到 7）均可填写。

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
            '每日工作内容。key 为 "1" 到 "7"（"1"=周一，"7"=周日），value 为 {schedule, execution}。',
          ),
      },
    },
    (input) =>
      handleToolAction(async () => {
        const result = await createWeekReportEntry(
          daysInputToWeekReportInput(input),
        )
        return textResult(
          `✅ 周报创建成功（id: ${result.id}, ${result.title}）`,
        )
      }),
  )

  server.registerTool(
    'em2_week-report_update',
    {
      description: `编辑已有的工作周报（仅限未提交的）。传入 days 会整体覆盖每日数据。

调用示例：
{
  "id": "报表ID",
  "days": {
    "1": {"schedule":"改后周一安排","execution":"改后周一完成"},
    "2": {"schedule":"改后周二安排","execution":"改后周二完成"}
  }
}`,
      inputSchema: {
        id: z.string().describe('周报 ID（从 list 获取）'),
        days: z
          .record(z.string(), dayEntrySchema)
          .optional()
          .describe(
            '每日工作内容（传入则整体覆盖）。key 为 "1" 到 "7"，value 为 {schedule, execution}。',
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
    'em2_week-report_delete',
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
    'em2_week-report_submit',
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
