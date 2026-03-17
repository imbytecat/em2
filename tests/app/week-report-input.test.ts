import { describe, expect, test } from 'bun:test'
import {
  parseSchedulesJson,
  parseWeek,
  parseWeekReportInputObject,
  parseYear,
  toWeekReportInput,
} from '@/app/week-report-input'

describe('week report input helpers', () => {
  test('parses valid schedule json into numeric day keys', () => {
    expect(parseSchedulesJson('{"1":"task A","5":"task B"}')).toEqual({
      1: 'task A',
      5: 'task B',
    })
  })

  test('rejects empty schedule json string', () => {
    expect(() => parseSchedulesJson('')).toThrow()
  })

  test('enforces MCP-compatible week validation', () => {
    expect(parseWeek(1)).toBe(1)
    expect(parseWeek(53)).toBe(53)
    expect(() => parseWeek(0)).toThrow()
    expect(() => parseWeek(54)).toThrow()
  })

  test('allows optional year and preserves normalized shape', () => {
    expect(parseYear(undefined)).toBeUndefined()

    expect(
      toWeekReportInput({
        year: 2026,
        week: 12,
        thisWeekSchedules: { 1: 'done' },
        inheritLastWeekPlan: true,
      }),
    ).toEqual({
      year: 2026,
      week: 12,
      thisWeekSchedules: { 1: 'done' },
      nextWeekSchedules: undefined,
      inheritLastWeekPlan: true,
      weekSummary: undefined,
      projectProgress: undefined,
    })
  })

  test('parses week report input objects from file-friendly payloads', () => {
    expect(
      parseWeekReportInputObject({
        year: 2026,
        week: 12,
        thisWeekSchedules: { 1: 'done' },
        weekSummary: 'summary',
      }),
    ).toEqual({
      year: 2026,
      week: 12,
      thisWeekSchedules: { 1: 'done' },
      nextWeekSchedules: undefined,
      inheritLastWeekPlan: undefined,
      weekSummary: 'summary',
      projectProgress: undefined,
    })
  })
})
