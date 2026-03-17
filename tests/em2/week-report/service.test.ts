import { beforeEach, describe, expect, mock, test } from 'bun:test'
import type { EM2Session } from '@/shared/types/em2'
import {
  getNumberProperty,
  getRecordProperty,
  getStringProperty,
  isRecord,
} from '@/shared/types/object'

const apiDeleteMock = mock<
  (
    session: EM2Session,
    path: string,
    params: Record<string, string | string[]>,
    data?: unknown,
  ) => Promise<unknown>
>(async () => ({ status: 'success' }))
const apiGetMock = mock<
  (session: EM2Session, path: string) => Promise<unknown>
>(async () => ({}))
const apiJsonPostMock = mock<
  (session: EM2Session, path: string, data: unknown) => Promise<unknown>
>(async () => ({ status: 'success' }))
const apiPutMock = mock<
  (
    session: EM2Session,
    path: string,
    id: string,
    data: unknown,
  ) => Promise<unknown>
>(async () => ({ status: 'success' }))
const apiPutWithParamsMock = mock<
  (
    session: EM2Session,
    path: string,
    params: Record<string, string>,
  ) => Promise<unknown>
>(async () => ({ status: 'success' }))

mock.module('@/domains/em2/shared/request', () => ({
  apiDelete: apiDeleteMock,
  apiGet: apiGetMock,
  apiJsonPost: apiJsonPostMock,
  apiPut: apiPutMock,
  apiPutWithParams: apiPutWithParamsMock,
}))

const { buildDayRows, dateFromWeek, getISOYearWeek } = await import(
  '@/domains/em2/week-report/domain'
)

const {
  createWeekReport,
  deleteWeekReport,
  getWeekReport,
  getWeekReportRows,
  listWeekReports,
  submitWeekReport,
  updateWeekReport,
} = await import('@/domains/em2/week-report/service')

function fmt(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function createSession(): EM2Session {
  return {
    baseUrl: 'https://example.com',
    cookies: new Map<string, string>(),
    loggedIn: true,
  }
}

interface RowStorePayload {
  added: Array<Record<string, unknown>>
  updated: Array<Record<string, unknown>>
  removed: Array<Record<string, unknown>>
}

interface CreatePayload {
  year?: number
  week?: number
  title?: string
  weekSummary?: string
  weekReportListThisStoreRows: RowStorePayload
  weekReportListNextStoreRows?: RowStorePayload
}

interface UpdatePayload extends CreatePayload {
  projectProgress?: string
}

function requireCall(call: unknown[] | undefined, message: string): unknown[] {
  if (!call) {
    throw new Error(message)
  }

  return call
}

function requireRecord(
  value: unknown,
  message: string,
): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(message)
  }

  return value
}

function requireString(value: unknown, message: string): string {
  if (typeof value !== 'string') {
    throw new Error(message)
  }

  return value
}

function requireRowStorePayload(
  value: unknown,
  label: string,
): RowStorePayload {
  const store = requireRecord(value, `${label} is invalid`)
  const added = store.added
  const updated = store.updated
  const removed = store.removed

  if (!Array.isArray(added) || !added.every(isRecord)) {
    throw new Error(`${label}.added is invalid`)
  }

  if (!Array.isArray(updated) || !updated.every(isRecord)) {
    throw new Error(`${label}.updated is invalid`)
  }

  if (!Array.isArray(removed) || !removed.every(isRecord)) {
    throw new Error(`${label}.removed is invalid`)
  }

  return { added, updated, removed }
}

function getCreatePayload(call: unknown[] | undefined): {
  path: string
  payload: CreatePayload
} {
  const resolvedCall = requireCall(call, 'apiJsonPost not called')
  const path = requireString(resolvedCall[1], 'apiJsonPost path is invalid')
  const payloadRecord = requireRecord(
    resolvedCall[2],
    'apiJsonPost payload is invalid',
  )

  return {
    path,
    payload: {
      year: getNumberProperty(payloadRecord, 'year'),
      week: getNumberProperty(payloadRecord, 'week'),
      title: getStringProperty(payloadRecord, 'title'),
      weekSummary: getStringProperty(payloadRecord, 'weekSummary'),
      weekReportListThisStoreRows: requireRowStorePayload(
        getRecordProperty(payloadRecord, 'weekReportListThisStoreRows'),
        'weekReportListThisStoreRows',
      ),
      weekReportListNextStoreRows: getRecordProperty(
        payloadRecord,
        'weekReportListNextStoreRows',
      )
        ? requireRowStorePayload(
            getRecordProperty(payloadRecord, 'weekReportListNextStoreRows'),
            'weekReportListNextStoreRows',
          )
        : undefined,
    },
  }
}

function getUpdatePayload(call: unknown[] | undefined): {
  path: string
  id: string
  payload: UpdatePayload
} {
  const resolvedCall = requireCall(call, 'apiPut not called')
  const path = requireString(resolvedCall[1], 'apiPut path is invalid')
  const id = requireString(resolvedCall[2], 'apiPut id is invalid')
  const payloadRecord = requireRecord(
    resolvedCall[3],
    'apiPut payload is invalid',
  )

  return {
    path,
    id,
    payload: {
      year: getNumberProperty(payloadRecord, 'year'),
      week: getNumberProperty(payloadRecord, 'week'),
      title: getStringProperty(payloadRecord, 'title'),
      weekSummary: getStringProperty(payloadRecord, 'weekSummary'),
      projectProgress: getStringProperty(payloadRecord, 'projectProgress'),
      weekReportListThisStoreRows: requireRowStorePayload(
        getRecordProperty(payloadRecord, 'weekReportListThisStoreRows'),
        'weekReportListThisStoreRows',
      ),
      weekReportListNextStoreRows: requireRowStorePayload(
        getRecordProperty(payloadRecord, 'weekReportListNextStoreRows'),
        'weekReportListNextStoreRows',
      ),
    },
  }
}

function getRowQueryType(data: unknown): string | undefined {
  const payload = requireRecord(data, 'row query payload is invalid')
  const filterModel = payload.filterModel
  if (!Array.isArray(filterModel)) {
    return undefined
  }

  const firstFilter = filterModel[0]
  if (!isRecord(firstFilter)) {
    return undefined
  }

  const filters = firstFilter.filters
  if (!Array.isArray(filters)) {
    return undefined
  }

  const firstTerm = filters[0]
  return isRecord(firstTerm) ? getStringProperty(firstTerm, 'term') : undefined
}

function findJsonPostCall(path: string): unknown[] {
  const call = apiJsonPostMock.mock.calls.find((entry) => entry[1] === path)
  return requireCall(call, `apiJsonPost not called for ${path}`)
}

beforeEach(() => {
  apiDeleteMock.mockClear()
  apiDeleteMock.mockImplementation(async () => ({ status: 'success' }))
  apiGetMock.mockClear()
  apiGetMock.mockImplementation(async () => ({}))
  apiJsonPostMock.mockClear()
  apiJsonPostMock.mockImplementation(async () => ({ status: 'success' }))
  apiPutMock.mockClear()
  apiPutMock.mockImplementation(async () => ({ status: 'success' }))
  apiPutWithParamsMock.mockClear()
  apiPutWithParamsMock.mockImplementation(async () => ({ status: 'success' }))
})

describe('dateFromWeek', () => {
  const cases: Array<{ input: [number, number, number]; expected: string }> = [
    { input: [2026, 12, 1], expected: '2026-03-16' },
    { input: [2021, 1, 1], expected: '2021-01-04' },
    { input: [2022, 1, 1], expected: '2022-01-03' },
    { input: [2027, 1, 1], expected: '2027-01-04' },
    { input: [2024, 1, 1], expected: '2024-01-01' },
    { input: [2020, 53, 1], expected: '2020-12-28' },
    { input: [2026, 1, 7], expected: '2026-01-04' },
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

describe('buildDayRows', () => {
  test('builds 7 day rows and fills missing schedules as empty strings', () => {
    const rows = buildDayRows(
      2026,
      12,
      'this',
      {
        1: '完成接口联调',
        5: '发布回归',
      },
      {
        1: '已联调',
      },
    )

    expect(rows.length).toBe(7)
    expect(rows[0]).toMatchObject({
      id: 'Airsoft.common.model.CrudModel-8',
      type: 'this',
      dayOfWeek: 1,
      schedule: '完成接口联调',
      execution: '已联调',
      allowDrag: true,
    })
    expect(rows[4]).toMatchObject({
      type: 'this',
      dayOfWeek: 5,
      schedule: '发布回归',
    })
    expect(rows[1]).toMatchObject({
      type: 'this',
      dayOfWeek: 2,
      schedule: '',
      execution: '',
    })
  })
})

describe('week report payloads', () => {
  test('createWeekReport sends full 7-day entries with normalized schedules', async () => {
    const session = createSession()
    apiGetMock.mockImplementation(async (_s, path) => {
      if (path === '/user/currentuser') {
        return { id: 'u-1', name: 'tester' }
      }
      return {}
    })

    await createWeekReport(session, {
      year: 2026,
      week: 12,
      thisWeekSchedules: { 1: '  安排 A  ', 2: '   ', 5: '安排 B' },
      thisWeekExecutions: { 1: '  完成 A  ', 5: '完成 B' },
      nextWeekSchedules: { 1: '计划 C' },
      weekSummary: '总结',
      projectProgress: '进展',
    })

    expect(apiJsonPostMock.mock.calls.length).toBe(2)
    const { path, payload } = getCreatePayload(findJsonPostCall('/week/report'))
    expect(path).toBe('/week/report')
    expect(payload.weekReportListThisStoreRows.added.length).toBe(7)
    expect(payload.weekReportListThisStoreRows.added[0]?.id).toBe(
      'Airsoft.common.model.CrudModel-8',
    )
    expect(payload.weekReportListThisStoreRows.added[0]?.schedule).toBe(
      '安排 A',
    )
    expect(payload.weekReportListThisStoreRows.added[0]?.execution).toBe(
      '完成 A',
    )
    expect(payload.weekReportListThisStoreRows.added[1]?.schedule).toBe('')
    expect(payload.weekReportListThisStoreRows.added[1]?.execution).toBe('')
    expect(payload.weekReportListThisStoreRows.added[4]?.schedule).toBe(
      '安排 B',
    )
    expect(payload.weekReportListThisStoreRows.added[4]?.execution).toBe(
      '完成 B',
    )
    expect(payload.weekReportListNextStoreRows?.added.length).toBe(7)
    expect(payload.weekReportListNextStoreRows?.added[0]?.schedule).toBe(
      '计划 C',
    )
    expect(payload.weekReportListNextStoreRows?.added[1]?.schedule).toBe('')

    const rememberPayload = requireRecord(
      findJsonPostCall('/daily/record/rember/updateOrSave')[2],
      'remember payload is invalid',
    )
    expect(rememberPayload).toEqual({
      owner: { id: 'u-1' },
      visibleUsers: [],
    })
  })

  test('createWeekReport inherits this-week schedules from last week plan and keeps next rows empty when not provided', async () => {
    const session = createSession()
    apiGetMock.mockImplementation(async (_s, path) => {
      if (path === '/user/currentuser') {
        return { id: 'u-1', name: 'tester' }
      }
      if (path === '/week/report/getLastWeekModel/2026/50/u-1') {
        return {
          model: {
            id: 'r-last',
            auditor: { audited: true },
            workflow: { id: 'wf-1' },
            requestTask: { id: 'task-1' },
          },
        }
      }
      return {}
    })

    apiJsonPostMock.mockImplementation(async (_s, path, data) => {
      if (path === '/weekReportList/r-last/list/query') {
        const type = getRowQueryType(data)
        if (type === 'next') {
          return {
            rows: [
              { type: 'next', dayOfWeek: 1, schedule: '承接上周计划 A' },
              { type: 'next', dayOfWeek: 3, schedule: '承接上周计划 B' },
            ],
          }
        }
      }

      return { status: 'success' }
    })

    await createWeekReport(session, {
      year: 2026,
      week: 50,
      inheritLastWeekPlan: true,
      weekSummary: '仅本周继承测试',
    })

    expect(apiJsonPostMock.mock.calls.length).toBe(3)
    expect(apiJsonPostMock.mock.calls[0]?.[1]).toBe(
      '/weekReportList/r-last/list/query',
    )

    const createCall = findJsonPostCall('/week/report')
    const createPayloadRecord = requireRecord(
      createCall[2],
      'create payload is invalid',
    )
    const { payload } = getCreatePayload(createCall)

    expect(payload.weekReportListThisStoreRows.added).toHaveLength(7)
    expect(payload.weekReportListThisStoreRows.added[0]?.schedule).toBe(
      '承接上周计划 A',
    )
    expect(payload.weekReportListThisStoreRows.added[0]?.execution).toBe('')
    expect(payload.weekReportListThisStoreRows.added[2]?.schedule).toBe(
      '承接上周计划 B',
    )
    expect(payload.weekReportListThisStoreRows.added[1]?.schedule).toBe('')
    expect(payload.weekReportListNextStoreRows).toBeUndefined()
    expect(createPayloadRecord.id).toBeUndefined()
    expect(createPayloadRecord.auditor).toBeUndefined()
    expect(createPayloadRecord.workflow).toBeUndefined()
    expect(createPayloadRecord.requestTask).toBeUndefined()
  })

  test('createWeekReport is stateless by default when this-week schedules are omitted', async () => {
    const session = createSession()
    apiGetMock.mockImplementation(async (_s, path) => {
      if (path === '/user/currentuser') {
        return { id: 'u-1', name: 'tester' }
      }
      if (path === '/week/report/getLastWeekModel/2026/50/u-1') {
        return { model: { id: 'r-last' } }
      }
      return {}
    })

    apiJsonPostMock.mockResolvedValue({ status: 'success' })

    await createWeekReport(session, {
      year: 2026,
      week: 50,
    })

    expect(apiJsonPostMock.mock.calls.length).toBe(2)
    const { path, payload } = getCreatePayload(findJsonPostCall('/week/report'))
    expect(path).toBe('/week/report')
    expect(payload.weekReportListThisStoreRows.added).toHaveLength(7)
    expect(
      payload.weekReportListThisStoreRows.added.every(
        (row) => row.schedule === '' && row.execution === '',
      ),
    ).toBe(true)
    expect(payload.weekReportListNextStoreRows).toBeUndefined()
  })

  test('createWeekReport does not inherit this-week schedules when empty map is explicitly provided', async () => {
    const session = createSession()
    apiGetMock.mockImplementation(async (_s, path) => {
      if (path === '/user/currentuser') {
        return { id: 'u-1', name: 'tester' }
      }
      if (path === '/week/report/getLastWeekModel/2026/50/u-1') {
        return { model: { id: 'r-last' } }
      }
      return {}
    })

    apiJsonPostMock.mockImplementation(async (_s, path, data) => {
      if (path === '/weekReportList/r-last/list/query') {
        const type = getRowQueryType(data)
        if (type === 'next') {
          return {
            rows: [{ type: 'next', dayOfWeek: 1, schedule: '不应被继承' }],
          }
        }
      }

      return { status: 'success' }
    })

    await createWeekReport(session, {
      year: 2026,
      week: 50,
      thisWeekSchedules: {},
    })

    expect(apiJsonPostMock.mock.calls.length).toBe(2)
    const { payload } = getCreatePayload(findJsonPostCall('/week/report'))

    expect(payload.weekReportListThisStoreRows.added).toHaveLength(7)
    expect(
      payload.weekReportListThisStoreRows.added.every(
        (row) => row.schedule === '' && row.execution === '',
      ),
    ).toBe(true)
  })

  test('updateWeekReport replaces rows and can clear existing entries', async () => {
    const session = createSession()
    apiGetMock.mockImplementation(async (_s, path) => {
      if (path === '/week/report/r-1') {
        return {
          model: {
            id: 'r-1',
            year: 2026,
            week: 12,
            weekSummary: 'old',
            owner: { id: 'u-1' },
          },
        }
      }
      return { id: 'u-1', name: 'tester' }
    })
    apiJsonPostMock.mockImplementation(async (_s, _path, data) => {
      const type = getRowQueryType(data)
      if (type === 'this') {
        return {
          rows: [
            {
              id: 'this-old-1',
              type: 'this',
              dayOfWeek: 1,
              schedule: '旧计划1',
              execution: '旧执行1',
            },
            {
              id: 'this-old-2',
              type: 'this',
              dayOfWeek: 2,
              schedule: '旧计划2',
              execution: '旧执行2',
            },
          ],
        }
      }
      return {
        rows: [
          {
            id: 'next-old-1',
            type: 'next',
            dayOfWeek: 2,
            schedule: '旧下周计划',
          },
        ],
      }
    })

    await updateWeekReport(session, 'r-1', {
      thisWeekSchedules: {},
      thisWeekExecutions: {},
      nextWeekSchedules: { 2: '  下周推进 D  ' },
    })

    expect(apiPutMock.mock.calls.length).toBe(1)
    const {
      path: putPath,
      id,
      payload,
    } = getUpdatePayload(apiPutMock.mock.calls[0])

    expect(putPath).toBe('/week/report')
    expect(id).toBe('r-1')
    expect(payload.weekReportListThisStoreRows.added).toHaveLength(5)
    expect(payload.weekReportListThisStoreRows.updated).toHaveLength(2)
    expect(payload.weekReportListThisStoreRows.updated[0]).toEqual(
      expect.objectContaining({
        id: 'this-old-1',
        schedule: '',
        execution: '',
      }),
    )
    expect(payload.weekReportListThisStoreRows.updated[1]).toEqual(
      expect.objectContaining({
        id: 'this-old-2',
        schedule: '',
        execution: '',
      }),
    )
    expect(payload.weekReportListThisStoreRows.updated[0]?.id).toBe(
      'this-old-1',
    )
    expect(payload.weekReportListThisStoreRows.updated[1]?.id).toBe(
      'this-old-2',
    )
    expect(payload.weekReportListThisStoreRows.removed).toEqual([])
    expect(payload.weekReportListNextStoreRows?.added).toHaveLength(6)
    expect(payload.weekReportListNextStoreRows?.updated).toHaveLength(1)
    expect(payload.weekReportListNextStoreRows?.updated[0]?.id).toBe(
      'next-old-1',
    )
    expect(payload.weekReportListNextStoreRows?.updated[0]?.schedule).toBe(
      '下周推进 D',
    )
    expect(payload.weekReportListNextStoreRows?.removed).toEqual([])
    expect(apiJsonPostMock.mock.calls[2]?.[1]).toBe(
      '/daily/record/rember/updateOrSave',
    )
  })

  test('updateWeekReport rebuilds day rows when only week changes', async () => {
    const session = createSession()
    apiGetMock.mockResolvedValue({
      model: {
        id: 'r-2',
        year: 2026,
        week: 12,
        owner: { id: 'u-2' },
      },
    })
    apiJsonPostMock.mockImplementation(async (_s, _path, data) => {
      const type = getRowQueryType(data)
      if (type === 'this') {
        return {
          rows: [
            {
              id: 'this-old-1',
              type: 'this',
              dayOfWeek: 1,
              schedule: '本周事项 A',
              datedate: 100,
              date: '周一/3.16',
            },
          ],
        }
      }
      return {
        rows: [
          {
            id: 'next-old-1',
            type: 'next',
            dayOfWeek: 2,
            schedule: '下周事项 B',
            datedate: 200,
            date: '周二/3.24',
          },
        ],
      }
    })

    await updateWeekReport(session, 'r-2', { week: 13 })

    expect(apiPutMock.mock.calls.length).toBe(1)
    const { payload } = getUpdatePayload(apiPutMock.mock.calls[0])

    expect(payload.title).toBe('2026年 - 第13周工作周报')
    expect(payload.weekReportListThisStoreRows.added).toHaveLength(6)
    expect(payload.weekReportListThisStoreRows.updated).toHaveLength(1)
    expect(payload.weekReportListThisStoreRows.updated[0]).toEqual(
      expect.objectContaining({
        type: 'this',
        id: 'this-old-1',
        dayOfWeek: 1,
        date: '周一/3.23',
        schedule: '本周事项 A',
        execution: '',
        datedate: dateFromWeek(2026, 13, 1).toISOString(),
      }),
    )
    expect(payload.weekReportListThisStoreRows.removed).toEqual([])
    expect(payload.weekReportListNextStoreRows?.added).toHaveLength(6)
    expect(payload.weekReportListNextStoreRows?.updated).toHaveLength(1)
    expect(payload.weekReportListNextStoreRows?.updated[0]).toEqual(
      expect.objectContaining({
        type: 'next',
        id: 'next-old-1',
        dayOfWeek: 2,
        date: '周二/3.31',
        schedule: '下周事项 B',
        datedate: dateFromWeek(2026, 14, 2).toISOString(),
      }),
    )
    expect(payload.weekReportListNextStoreRows?.removed).toEqual([])
    expect(payload.weekReportListNextStoreRows?.added[0]?.schedule).toBe('')
    expect(apiJsonPostMock.mock.calls[2]?.[1]).toBe(
      '/daily/record/rember/updateOrSave',
    )
  })

  test('updateWeekReport summary-only edit does not fetch day rows', async () => {
    const session = createSession()
    apiGetMock.mockResolvedValue({
      model: {
        id: 'r-5',
        year: 2026,
        week: 12,
        weekSummary: '旧总结',
        owner: { id: 'u-5' },
      },
    })

    await updateWeekReport(session, 'r-5', {
      weekSummary: '新总结',
    })

    expect(apiJsonPostMock.mock.calls.length).toBe(1)
    expect(apiPutMock.mock.calls.length).toBe(1)
    const payload = requireRecord(
      requireCall(apiPutMock.mock.calls[0], 'apiPut not called')[3],
      'apiPut payload is invalid',
    )
    expect(payload.weekSummary).toBe('新总结')
    expect(payload.weekReportListThisStoreRows).toBeUndefined()
    expect(payload.weekReportListNextStoreRows).toBeUndefined()
    expect(apiJsonPostMock.mock.calls[0]?.[1]).toBe(
      '/daily/record/rember/updateOrSave',
    )
  })

  test('createWeekReport supports using this year next week input', async () => {
    const session = createSession()
    apiGetMock.mockImplementation(async (_s, path) => {
      if (path === '/user/currentuser') {
        return { id: 'u-1', name: 'tester' }
      }
      return {}
    })

    const now = new Date()
    const sevenDaysLater = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 7,
    )
    const next = getISOYearWeek(sevenDaysLater)

    await createWeekReport(session, {
      year: next.year,
      week: next.week,
      thisWeekSchedules: { 1: '未来一周安排验证' },
      thisWeekExecutions: { 1: '未来一周完成验证' },
      nextWeekSchedules: { 1: '未来两周预排' },
    })

    expect(apiJsonPostMock.mock.calls.length).toBe(2)
    const { payload } = getCreatePayload(findJsonPostCall('/week/report'))
    expect(payload.year).toBe(next.year)
    expect(payload.week).toBe(next.week)
    expect(payload.title).toBe(`${next.year}年 - 第${next.week}周工作周报`)
    expect(payload.weekReportListThisStoreRows.added).toHaveLength(7)
    expect(payload.weekReportListThisStoreRows.added[0]).toEqual(
      expect.objectContaining({
        dayOfWeek: 1,
        schedule: '未来一周安排验证',
        execution: '未来一周完成验证',
      }),
    )
    expect(payload.weekReportListNextStoreRows?.added).toHaveLength(7)
    expect(payload.weekReportListNextStoreRows?.added[0]).toEqual(
      expect.objectContaining({ dayOfWeek: 1 }),
    )
  })
})

describe('week report api wrappers', () => {
  test('list/get/getRows/delete/submit use expected EM2 endpoints', async () => {
    const session = createSession()

    await listWeekReports(session, 2, 15)
    await getWeekReport(session, 'r-3')
    await getWeekReportRows(session, 'r-3')
    await deleteWeekReport(session, ['r-3', 'r-4'])
    await submitWeekReport(session, ['r-3', 'r-4'])

    expect(apiJsonPostMock.mock.calls.length).toBe(3)
    expect(apiJsonPostMock.mock.calls[0]?.[1]).toBe('/week/report/query')
    expect(apiJsonPostMock.mock.calls[0]?.[2]).toMatchObject({
      page: 2,
      start: 15,
      limit: 15,
      pagination: true,
    })
    expect(apiJsonPostMock.mock.calls[1]?.[1]).toBe(
      '/weekReportList/r-3/list/query',
    )
    expect(apiJsonPostMock.mock.calls[1]?.[2]).toMatchObject({
      filterModel: [
        { field: 'type', filters: [{ term: 'this', condition: 'EXACT' }] },
      ],
      page: 1,
      start: 0,
      limit: 50,
      pagination: true,
    })
    expect(apiJsonPostMock.mock.calls[2]?.[1]).toBe(
      '/weekReportList/r-3/list/query',
    )
    expect(apiJsonPostMock.mock.calls[2]?.[2]).toMatchObject({
      filterModel: [
        { field: 'type', filters: [{ term: 'next', condition: 'EXACT' }] },
      ],
      page: 1,
      start: 0,
      limit: 50,
      pagination: true,
    })

    expect(apiGetMock.mock.calls.length).toBe(1)
    expect(apiGetMock.mock.calls[0]?.[1]).toBe('/week/report/r-3')

    expect(apiDeleteMock.mock.calls.length).toBe(1)
    expect(apiDeleteMock.mock.calls[0]?.[1]).toBe('/week/report/deleteMany')
    expect(apiDeleteMock.mock.calls[0]?.[2]).toEqual({ id: ['r-3', 'r-4'] })
    expect(apiDeleteMock.mock.calls[0]?.[3]).toEqual({})

    expect(apiPutWithParamsMock.mock.calls.length).toBe(1)
    expect(apiPutWithParamsMock.mock.calls[0]?.[1]).toBe(
      '/week/report/batch/audit/workflow',
    )
    expect(apiPutWithParamsMock.mock.calls[0]?.[2]).toEqual({
      id: 'r-3,r-4',
      formCode: 'WeekReport',
    })
  })
})
