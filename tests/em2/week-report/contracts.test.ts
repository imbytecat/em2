import { describe, expect, test } from 'bun:test'
import {
  buildCreateResultView,
  buildDetailView,
  buildListView,
} from '@/domains/em2/week-report/contracts'

describe('week report view builders', () => {
  test('buildListView formats dates and maps audit status', () => {
    const view = buildListView(
      {
        totalRows: 2,
        rows: [
          {
            id: 'r-1',
            title: '第一周',
            year: 2026,
            week: 1,
            startDate: 1736121600000,
            endDate: 1736640000000,
            auditor: { audited: true },
            modificationDate: 1736726400000,
          },
          {
            id: 'r-2',
            title: '第二周',
            year: 2026,
            week: 2,
            startDate: 1736726400000,
            endDate: 1737244800000,
            auditor: null,
          },
        ],
      },
      1,
      10,
    )

    expect(view.total).toBe(2)
    expect(view.page).toBe(1)
    expect(view.limit).toBe(10)
    expect(view.items).toHaveLength(2)

    const first = view.items[0]
    expect(first?.id).toBe('r-1')
    expect(first?.title).toBe('第一周')
    expect(first?.status).toBe('已审核')
    expect(first?.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(first?.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(first?.updatedAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
    )

    const second = view.items[1]
    expect(second?.status).toBe('未审核')
    expect(second?.updatedAt).toBe('')
  })

  test('buildDetailView extracts model fields and converts rows to days', () => {
    const view = buildDetailView(
      {
        model: {
          id: 'r-1',
          title: '2026年-第12周',
          year: 2026,
          week: 12,
          startDate: 1772985600000,
          endDate: 1773504000000,
          auditor: { audited: false },
          modificationDate: 1773636526000,
        },
      },
      [
        { type: 'this', dayOfWeek: 1, schedule: '安排A', execution: '完成A' },
        { type: 'this', dayOfWeek: 3, schedule: '安排B', execution: '' },
        { type: 'this', dayOfWeek: 5, schedule: '', execution: '' },
        { type: 'next', dayOfWeek: 1, schedule: '下周计划' },
      ],
    )

    expect(view.id).toBe('r-1')
    expect(view.title).toBe('2026年-第12周')
    expect(view.year).toBe(2026)
    expect(view.week).toBe(12)
    expect(view.status).toBe('未审核')
    expect(view.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(view.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(view.updatedAt).toBeTruthy()

    expect(Object.keys(view.days)).toEqual(['1', '3'])
    expect(view.days['1']).toEqual({ schedule: '安排A', execution: '完成A' })
    expect(view.days['3']).toEqual({ schedule: '安排B', execution: '' })
  })

  test('buildDetailView filters out empty days', () => {
    const view = buildDetailView(
      { model: { id: 'r-1', title: 'test', year: 2026, week: 1 } },
      [
        { type: 'this', dayOfWeek: 1, schedule: '', execution: '' },
        { type: 'this', dayOfWeek: 2, schedule: 'has content', execution: '' },
      ],
    )
    expect(Object.keys(view.days)).toEqual(['2'])
  })

  test('buildDetailView handles missing model gracefully', () => {
    const view = buildDetailView(null, [])
    expect(view.id).toBe('')
    expect(view.year).toBe(0)
    expect(view.days).toEqual({})
  })

  test('buildCreateResultView extracts model fields', () => {
    expect(
      buildCreateResultView({
        status: 'success',
        model: { id: 'new-1', title: '新周报', year: 2026, week: 12 },
      }),
    ).toEqual({ id: 'new-1', title: '新周报', year: 2026, week: 12 })
  })

  test('buildCreateResultView handles missing model', () => {
    expect(buildCreateResultView({ status: 'error' })).toEqual({
      id: '',
      title: '',
      year: 0,
      week: 0,
    })
  })
})
