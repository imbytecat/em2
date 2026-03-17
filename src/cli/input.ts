import { readFile } from 'node:fs/promises'
import { parseWeekReportInputObject } from '@/app/week-report-input'
import type { WeekReportInput } from '@/domains/em2/week-report/domain'

export function mergeWeekReportInput(
  base: WeekReportInput,
  overrides: Partial<WeekReportInput>,
): WeekReportInput {
  const merged: WeekReportInput = { ...base }

  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) {
      Reflect.set(merged, key, value)
    }
  }

  return merged
}

export async function loadWeekReportInputFile(
  filePath: string,
): Promise<WeekReportInput> {
  let text: string

  try {
    text = await readFile(filePath, 'utf8')
  } catch (error) {
    throw new Error(
      `failed to read input file ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
    )
  }

  let parsed: unknown

  try {
    parsed = JSON.parse(text)
  } catch (error) {
    throw new Error(
      `input file ${filePath} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    )
  }

  return parseWeekReportInputObject(parsed)
}
