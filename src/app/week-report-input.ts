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

export const dayScheduleSchema = z
  .record(z.coerce.number().int().min(1).max(7), z.string())
  .optional()
  .describe('每日工作安排，key 为星期几（1=周一 ~ 7=周日），value 为工作内容')

interface WeekReportInputSource {
  year?: number
  week?: number
  thisWeekSchedules?: Record<number, string>
  nextWeekSchedules?: Record<number, string>
  inheritLastWeekPlan?: boolean
  weekSummary?: string
  projectProgress?: string
}

export const weekReportInputSchema = z.object({
  year: yearSchema,
  week: weekSchema,
  thisWeekSchedules: dayScheduleSchema,
  nextWeekSchedules: dayScheduleSchema,
  inheritLastWeekPlan: z.boolean().optional(),
  weekSummary: z.string().optional(),
  projectProgress: z.string().optional(),
})

export function toWeekReportInput(
  source: WeekReportInputSource,
): WeekReportInput {
  return {
    year: source.year,
    week: source.week,
    thisWeekSchedules: source.thisWeekSchedules,
    nextWeekSchedules: source.nextWeekSchedules,
    inheritLastWeekPlan: source.inheritLastWeekPlan,
    weekSummary: source.weekSummary,
    projectProgress: source.projectProgress,
  }
}

export function parseSchedulesJson(value: string | undefined) {
  if (value === undefined) {
    return undefined
  }

  const parsed: unknown = JSON.parse(value)
  const result = dayScheduleSchema.safeParse(parsed)
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new Error(issue?.message ?? 'schedule JSON is invalid')
  }

  return result.data
}

export function parseYear(value: number | undefined) {
  const result = yearSchema.safeParse(value)
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new Error(issue?.message ?? 'year is invalid')
  }

  return result.data
}

export function parseWeek(value: number | undefined) {
  const result = weekSchema.safeParse(value)
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new Error(issue?.message ?? 'week is invalid')
  }

  return result.data
}

export function parseWeekReportInputObject(value: unknown): WeekReportInput {
  const result = weekReportInputSchema.safeParse(value)
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new Error(issue?.message ?? 'week report input is invalid')
  }

  return toWeekReportInput(result.data)
}
