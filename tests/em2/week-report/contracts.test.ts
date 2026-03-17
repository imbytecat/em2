import { describe, expect, test } from 'bun:test'
import {
  buildWeekReportDetailPayload,
  buildWeekReportListPayload,
  getWeekReportAuditState,
} from '@/domains/em2/week-report/contracts'

describe('week report contracts helpers', () => {
  test('buildWeekReportListPayload maps audit state into stable summary rows', () => {
    const payload = buildWeekReportListPayload(
      {
        totalRows: 2,
        rows: [
          {
            id: 'r-1',
            title: '第一周',
            year: 2026,
            week: 1,
            startDate: '2026-01-05',
            endDate: '2026-01-11',
            auditor: { audited: true },
            creationDate: '2026-01-12',
            modificationDate: '2026-01-12',
          },
          {
            id: 'r-2',
            title: '第二周',
            year: 2026,
            week: 2,
            startDate: '2026-01-12',
            endDate: '2026-01-18',
            auditor: null,
          },
        ],
      },
      3,
      10,
    )

    expect(payload).toEqual({
      totalRows: 2,
      page: 3,
      limit: 10,
      rows: [
        {
          id: 'r-1',
          title: '第一周',
          year: 2026,
          week: 1,
          startDate: '2026-01-05',
          endDate: '2026-01-11',
          audited: true,
          submitStatus: '已审核',
          creationDate: '2026-01-12',
          modificationDate: '2026-01-12',
        },
        {
          id: 'r-2',
          title: '第二周',
          year: 2026,
          week: 2,
          startDate: '2026-01-12',
          endDate: '2026-01-18',
          audited: false,
          submitStatus: '未审核',
          creationDate: undefined,
          modificationDate: undefined,
        },
      ],
    })
  })

  test('buildWeekReportDetailPayload sorts rows and adds grouped counts', () => {
    const payload = buildWeekReportDetailPayload(
      { model: { id: 'r-1' }, title: '周报详情' },
      [
        { id: 'n-2', type: 'next', dayOfWeek: 2, schedule: 'next-2' },
        { id: 't-3', type: 'this', dayOfWeek: 3, schedule: 'this-3' },
        { id: 't-1', type: 'this', dayOfWeek: 1, schedule: 'this-1' },
      ],
    )

    expect(payload).toMatchObject({
      title: '周报详情',
      rowsCount: { thisWeek: 2, nextWeek: 1 },
    })
    expect(payload.thisWeekRows.map((row) => row.id)).toEqual(['t-1', 't-3'])
    expect(payload.nextWeekRows.map((row) => row.id)).toEqual(['n-2'])
  })

  test('getWeekReportAuditState reads title and audit flag from detail payload', () => {
    expect(
      getWeekReportAuditState({
        model: { title: '已提交周报', auditor: { audited: true } },
      }),
    ).toEqual({ audited: true, title: '已提交周报' })

    expect(getWeekReportAuditState({ model: {} })).toEqual({
      audited: false,
      title: undefined,
    })
  })
})
