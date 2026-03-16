import { describe, expect, test } from 'bun:test'
import { dateFromWeek, getISOYearWeek } from '../lib/week-report'

function fmt(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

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
    test(`${year}-W${String(week).padStart(2, '0')}-${dayOfWeek} → ${expected}`, () => {
      expect(fmt(dateFromWeek(year, week, dayOfWeek))).toBe(expected)
    })
  }
})

describe('getISOYearWeek', () => {
  const cases = [
    { input: new Date(2026, 2, 16), expected: { year: 2026, week: 12 } },
    { input: new Date(2021, 0, 4), expected: { year: 2021, week: 1 } },
    { input: new Date(2024, 11, 31), expected: { year: 2025, week: 1 } },
    { input: new Date(2024, 11, 30), expected: { year: 2025, week: 1 } },
    { input: new Date(2020, 11, 28), expected: { year: 2020, week: 53 } },
  ]

  for (const { input, expected } of cases) {
    test(`${fmt(input)} → W${expected.week} of ${expected.year}`, () => {
      expect(getISOYearWeek(input)).toEqual(expected)
    })
  }
})
