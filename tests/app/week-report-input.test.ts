import { describe, expect, test } from 'bun:test'
import {
  daysInputToWeekReportInput,
  parseDaysInputObject,
  parseWeek,
  parseYear,
} from '@/app/week-report-input'

describe('week report input helpers', () => {
  test('enforces week validation', () => {
    expect(parseWeek(1)).toBe(1)
    expect(parseWeek(53)).toBe(53)
    expect(() => parseWeek(0)).toThrow()
    expect(() => parseWeek(54)).toThrow()
  })

  test('allows optional year', () => {
    expect(parseYear(undefined)).toBeUndefined()
    expect(parseYear(2026)).toBe(2026)
  })

  test('converts days input to internal WeekReportInput', () => {
    expect(
      daysInputToWeekReportInput({
        year: 2026,
        week: 12,
        days: {
          '1': { schedule: '周一安排', execution: '周一完成' },
          '3': { schedule: '周三安排', execution: '周三完成' },
        },
      }),
    ).toEqual({
      year: 2026,
      week: 12,
      thisWeekSchedules: { '1': '周一安排', '3': '周三安排' },
      thisWeekExecutions: { '1': '周一完成', '3': '周三完成' },
    })
  })

  test('parses days input from JSON-like object', () => {
    const result = parseDaysInputObject({
      year: 2026,
      week: 12,
      days: {
        '1': { schedule: 'task A', execution: 'done A' },
      },
    })

    expect(result.year).toBe(2026)
    expect(result.week).toBe(12)
    expect(result.days['1']).toEqual({
      schedule: 'task A',
      execution: 'done A',
    })
  })

  test('rejects invalid days input', () => {
    expect(() => parseDaysInputObject({ year: 2026 })).toThrow()
    expect(() =>
      parseDaysInputObject({
        days: { '1': { schedule: 'only schedule' } },
      }),
    ).toThrow()
  })
})
