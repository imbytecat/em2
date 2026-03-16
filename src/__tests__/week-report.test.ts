import { describe, expect, test } from 'bun:test'

type DateFromWeek = (year: number, week: number, dayOfWeek: number) => Date
type ISOYearWeek = (date?: Date) => { year: number; week: number }

function formatLocalDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

async function loadDateFromWeek(): Promise<DateFromWeek> {
  const source = await Bun.file(
    new URL('../lib/week-report.ts', import.meta.url),
  ).text()
  const transpiler = new Bun.Transpiler({ loader: 'ts' })
  const js = transpiler.transformSync(source)
  const match = js.match(
    /function dateFromWeek\(year, week, dayOfWeek\) \{[\s\S]*?\n\}/,
  )

  if (!match) {
    throw new Error('Failed to locate private dateFromWeek implementation')
  }

  return new Function(`${match[0]}; return dateFromWeek;`)() as DateFromWeek
}

async function loadGetISOYearWeek(): Promise<ISOYearWeek> {
  const mod = (await import('../lib/week-report')) as {
    getISOYearWeek?: ISOYearWeek
  }

  if (typeof mod.getISOYearWeek !== 'function') {
    throw new Error('Expected getISOYearWeek to be exported')
  }

  return mod.getISOYearWeek
}

describe('week report ISO week helpers', () => {
  describe('dateFromWeek', () => {
    const cases = [
      { input: [2026, 12, 1] as const, expected: '2026-03-16' },
      { input: [2021, 1, 1] as const, expected: '2021-01-04' },
      { input: [2022, 1, 1] as const, expected: '2022-01-03' },
      { input: [2027, 1, 1] as const, expected: '2027-01-04' },
      { input: [2024, 1, 1] as const, expected: '2024-01-01' },
      { input: [2020, 53, 1] as const, expected: '2020-12-28' },
      { input: [2026, 1, 7] as const, expected: '2026-01-04' },
    ]

    for (const { input, expected } of cases) {
      const [year, week, dayOfWeek] = input

      test(`maps ${year}-W${String(week).padStart(2, '0')}-${dayOfWeek} to ${expected}`, async () => {
        const dateFromWeek = await loadDateFromWeek()
        expect(formatLocalDate(dateFromWeek(year, week, dayOfWeek))).toBe(
          expected,
        )
      })
    }
  })

  describe('getISOYearWeek', () => {
    const cases = [
      {
        input: new Date(2026, 2, 16),
        expected: { year: 2026, week: 12 },
      },
      {
        input: new Date(2021, 0, 4),
        expected: { year: 2021, week: 1 },
      },
      {
        input: new Date(2024, 11, 31),
        expected: { year: 2025, week: 1 },
      },
      {
        input: new Date(2024, 11, 30),
        expected: { year: 2025, week: 1 },
      },
      {
        input: new Date(2020, 11, 28),
        expected: { year: 2020, week: 53 },
      },
    ]

    for (const { input, expected } of cases) {
      test(`returns ISO week for ${formatLocalDate(input)}`, async () => {
        const getISOYearWeek = await loadGetISOYearWeek()
        expect(getISOYearWeek(input)).toEqual(expected)
      })
    }
  })
})
