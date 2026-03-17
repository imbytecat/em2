import { readFile } from 'node:fs/promises'
import { type DaysInput, parseDaysInputObject } from '@/app/week-report-input'

export async function loadDaysInputFile(filePath: string): Promise<DaysInput> {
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

  return parseDaysInputObject(parsed)
}
