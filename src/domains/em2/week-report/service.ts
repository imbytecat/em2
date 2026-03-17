import {
  apiDelete,
  apiGet,
  apiJsonPost,
  apiPut,
  apiPutWithParams,
} from '@/domains/em2/shared/request'
import type { EM2Session } from '@/shared/types/em2'
import {
  getNumberProperty,
  getRecordProperty,
  getStringProperty,
  isRecord,
} from '@/shared/types/object'
import type {
  EM2ApiResponse,
  WeekReportCreateResponse,
  WeekReportListResponse,
  WeekReportRow,
} from './contracts'
import type { WeekReportInput } from './domain'
import {
  assertValidISOWeek,
  buildDayRows,
  dateFromWeek,
  getISOYearWeek,
  normalizeSchedules,
  pickSchedulesFromRows,
} from './domain'

interface WeekReportRowsResponse {
  rows?: WeekReportRow[]
}

interface LastWeekModelResponse {
  model?: Record<string, unknown> | null
}

function parseWeekReportRowsResponse(value: unknown): WeekReportRowsResponse {
  if (!isRecord(value)) {
    return {}
  }

  const rows = value.rows
  if (!Array.isArray(rows)) {
    return {}
  }

  return { rows: rows.filter(isRecord) }
}

function parseLastWeekModelResponse(value: unknown): LastWeekModelResponse {
  if (!isRecord(value)) {
    return {}
  }

  const model = getRecordProperty(value, 'model')
  return { model: model ?? null }
}

function requireWeekReportModel(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error('周报详情格式异常')
  }

  const model = getRecordProperty(value, 'model')
  if (!model) {
    throw new Error('周报详情格式异常')
  }

  return model
}

function requireNumberField(
  value: Record<string, unknown>,
  key: string,
): number {
  const field = getNumberProperty(value, key)
  if (field === undefined) {
    throw new Error(`周报字段缺失或格式异常: ${key}`)
  }

  return field
}

export async function listWeekReports(
  session: EM2Session,
  page = 1,
  limit = 10,
): Promise<WeekReportListResponse> {
  return apiJsonPost<WeekReportListResponse>(session, '/week/report/query', {
    query: null,
    dateFilters: [
      {
        field: 'creationDate',
        type: 'ALL',
        startDate: null,
        endDate: null,
      },
    ],
    filterModel: [],
    gridtype: 'EXTJS',
    pagination: true,
    page,
    start: (page - 1) * limit,
    limit,
  })
}

export async function getWeekReport(session: EM2Session, id: string) {
  return apiGet<unknown>(session, `/week/report/${id}`)
}

export async function getWeekReportRows(
  session: EM2Session,
  reportId: string,
): Promise<WeekReportRow[]> {
  const [thisRows, nextRows] = await Promise.all([
    queryWeekReportRowsByType(session, reportId, 'this', 50),
    queryWeekReportRowsByType(session, reportId, 'next', 50),
  ])
  return [...thisRows, ...nextRows]
}

async function queryWeekReportRowsByType(
  session: EM2Session,
  reportId: string,
  type: 'this' | 'next',
  limit = 50,
): Promise<WeekReportRow[]> {
  const result = parseWeekReportRowsResponse(
    await apiJsonPost<unknown>(
      session,
      `/weekReportList/${reportId}/list/query`,
      {
        filterModel: [
          {
            field: 'type',
            filters: [{ term: type, condition: 'EXACT' }],
          },
        ],
        query: null,
        gridtype: 'EXTJS',
        pagination: true,
        page: 1,
        start: 0,
        limit,
      },
    ),
  )
  return result.rows ?? []
}

async function getLastWeekModel(
  session: EM2Session,
  year: number,
  week: number,
  ownerId: string,
) {
  return parseLastWeekModelResponse(
    await apiGet<unknown>(
      session,
      `/week/report/getLastWeekModel/${year}/${week}/${ownerId}`,
    ),
  )
}

async function getCurrentUser(
  session: EM2Session,
): Promise<Record<string, unknown>> {
  if (session.cachedUser) return session.cachedUser
  const user = await apiGet<Record<string, unknown>>(
    session,
    '/user/currentuser',
  )
  session.cachedUser = user
  return user
}

export async function createWeekReport(
  session: EM2Session,
  input: WeekReportInput,
): Promise<WeekReportCreateResponse> {
  const current = getISOYearWeek()
  const year = input.year ?? current.year
  const week = input.week ?? current.week
  assertValidISOWeek(year, week)

  const startDate = dateFromWeek(year, week, 1)
  const endDate = dateFromWeek(year, week, 7)
  const nextMon = dateFromWeek(year, week + 1, 1)
  const plan = getISOYearWeek(nextMon)
  const planStartDate = nextMon
  const planEndDate = dateFromWeek(year, week + 1, 7)

  const owner = await getCurrentUser(session)
  const ownerId = getStringProperty(owner, 'id') ?? ''
  const lastWeekModel = ownerId
    ? await getLastWeekModel(session, year, week, ownerId)
    : null
  const thisWeekSchedules = normalizeSchedules(input.thisWeekSchedules)
  const shouldIncludeNextWeekRows = input.nextWeekSchedules !== undefined
  const nextWeekSchedules = shouldIncludeNextWeekRows
    ? normalizeSchedules(input.nextWeekSchedules)
    : undefined

  const templateEntity =
    lastWeekModel?.model && typeof lastWeekModel.model === 'object'
      ? lastWeekModel.model
      : {}

  const lastWeekReportId =
    lastWeekModel?.model && typeof lastWeekModel.model.id === 'string'
      ? lastWeekModel.model.id
      : ''
  const inheritedThisWeekSchedules =
    input.inheritLastWeekPlan === true &&
    input.thisWeekSchedules === undefined &&
    lastWeekReportId
      ? pickSchedulesFromRows(
          await queryWeekReportRowsByType(
            session,
            lastWeekReportId,
            'next',
            50,
          ),
        )
      : {}
  const effectiveThisWeekSchedules =
    input.thisWeekSchedules === undefined
      ? inheritedThisWeekSchedules
      : thisWeekSchedules

  const entity: Record<string, unknown> = {
    ...templateEntity,
    formCode: 'WeekReport',
    owner,
    visibleRangeType: 'PARENTS',
    visibleUsers: [],
    year,
    week,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    planYear: plan.year,
    planWeek: plan.week,
    planStartDate: planStartDate.toISOString(),
    planEndDate: planEndDate.toISOString(),
    title: `${year}年 - 第${week}周工作周报`,
    weekSummary: input.weekSummary ?? '',
    projectProgress: input.projectProgress ?? '',
    weekReportListThisStoreRows: {
      added: buildDayRows(year, week, 'this', effectiveThisWeekSchedules),
      updated: [],
      removed: [],
    },
    weekReportListNextStoreRows: {
      added: shouldIncludeNextWeekRows
        ? buildDayRows(year, week, 'next', nextWeekSchedules ?? {})
        : [],
      updated: [],
      removed: [],
    },
  }

  return apiJsonPost(session, '/week/report', entity)
}

export async function updateWeekReport(
  session: EM2Session,
  id: string,
  input: WeekReportInput,
): Promise<EM2ApiResponse> {
  const entity = requireWeekReportModel(await getWeekReport(session, id))

  const originalYear = requireNumberField(entity, 'year')
  const originalWeek = requireNumberField(entity, 'week')
  const targetYear = input.year ?? originalYear
  const targetWeek = input.week ?? originalWeek
  const yearChanged = targetYear !== originalYear
  const weekChanged = targetWeek !== originalWeek
  const weekOrYearChanged = yearChanged || weekChanged
  const needsRowData =
    input.thisWeekSchedules !== undefined ||
    input.nextWeekSchedules !== undefined ||
    weekOrYearChanged
  const existingRows = needsRowData ? await getWeekReportRows(session, id) : []

  if (input.year !== undefined) entity.year = targetYear
  if (input.week !== undefined) entity.week = targetWeek
  if (input.weekSummary !== undefined) entity.weekSummary = input.weekSummary
  if (input.projectProgress !== undefined)
    entity.projectProgress = input.projectProgress

  const year = requireNumberField(entity, 'year')
  const week = requireNumberField(entity, 'week')
  assertValidISOWeek(year, week)
  const nextMon = dateFromWeek(year, week + 1, 1)
  const plan = getISOYearWeek(nextMon)

  entity.startDate = dateFromWeek(year, week, 1).toISOString()
  entity.endDate = dateFromWeek(year, week, 7).toISOString()
  entity.planYear = plan.year
  entity.planWeek = plan.week
  entity.planStartDate = nextMon.toISOString()
  entity.planEndDate = dateFromWeek(year, week + 1, 7).toISOString()
  entity.title = `${year}年 - 第${week}周工作周报`

  const oldThisRows = existingRows.filter((r) => r.type === 'this')
  const oldNextRows = existingRows.filter((r) => r.type === 'next')

  if (input.thisWeekSchedules !== undefined || weekOrYearChanged) {
    const thisWeekSchedules =
      input.thisWeekSchedules !== undefined
        ? normalizeSchedules(input.thisWeekSchedules)
        : pickSchedulesFromRows(oldThisRows)
    entity.weekReportListThisStoreRows = {
      added: buildDayRows(year, week, 'this', thisWeekSchedules),
      updated: [],
      removed: oldThisRows,
    }
  }

  if (input.nextWeekSchedules !== undefined || weekOrYearChanged) {
    const nextWeekSchedules =
      input.nextWeekSchedules !== undefined
        ? normalizeSchedules(input.nextWeekSchedules)
        : pickSchedulesFromRows(oldNextRows)
    entity.weekReportListNextStoreRows = {
      added: buildDayRows(year, week, 'next', nextWeekSchedules),
      updated: [],
      removed: oldNextRows,
    }
  }

  return apiPut<EM2ApiResponse>(session, '/week/report', id, entity)
}

export async function deleteWeekReport(
  session: EM2Session,
  ids: string[],
): Promise<EM2ApiResponse> {
  return apiDelete<EM2ApiResponse>(session, '/week/report', ids)
}

export async function submitWeekReport(
  session: EM2Session,
  ids: string[],
): Promise<EM2ApiResponse> {
  return apiPutWithParams<EM2ApiResponse>(
    session,
    '/week/report/batch/audit/workflow',
    {
      id: ids.join(','),
      formCode: 'WeekReport',
    },
  )
}
