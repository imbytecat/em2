import { z } from 'zod'
import type { WeekReportInput } from '@/domains/em2/week-report/domain'

export const yearSchema = z.number().int().optional().describe('年份')

export const weekSchema = z
  .number()
  .int()
  .min(1)
  .max(53)
  .optional()
  .describe('周次')

export const dayEntrySchema = z.object({
  schedule: z.string().describe('当天工作安排'),
  execution: z.string().describe('当天完成情况'),
})

export type DayEntry = z.infer<typeof dayEntrySchema>

export const daysSchema = z
  .record(z.string(), dayEntrySchema)
  .describe(
    '每日工作内容，key 为星期几（"1"=周一 ~ "7"=周日），value 包含 schedule 和 execution',
  )

export interface DaysInput {
  year?: number
  week?: number
  days: Record<string, DayEntry>
}

export const daysInputSchema = z.object({
  year: yearSchema,
  week: weekSchema,
  days: daysSchema,
})

function splitDays(days: Record<string, DayEntry>): {
  thisWeekSchedules: Record<string, string>
  thisWeekExecutions: Record<string, string>
} {
  const thisWeekSchedules: Record<string, string> = {}
  const thisWeekExecutions: Record<string, string> = {}
  for (const [day, entry] of Object.entries(days)) {
    thisWeekSchedules[day] = entry.schedule
    thisWeekExecutions[day] = entry.execution
  }
  return { thisWeekSchedules, thisWeekExecutions }
}

export function daysInputToWeekReportInput(input: DaysInput): WeekReportInput {
  const { thisWeekSchedules, thisWeekExecutions } = splitDays(input.days)
  return {
    year: input.year,
    week: input.week,
    thisWeekSchedules,
    thisWeekExecutions,
  }
}

export function parseDaysInputObject(value: unknown): DaysInput {
  const result = daysInputSchema.safeParse(value)
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new Error(issue?.message ?? 'days input is invalid')
  }
  return result.data
}

export function parseYear(value: number | undefined) {
  const result = yearSchema.safeParse(value)
  if (!result.success) {
    throw new Error(result.error.issues[0]?.message ?? 'year is invalid')
  }
  return result.data
}

export function parseWeek(value: number | undefined) {
  const result = weekSchema.safeParse(value)
  if (!result.success) {
    throw new Error(result.error.issues[0]?.message ?? 'week is invalid')
  }
  return result.data
}
