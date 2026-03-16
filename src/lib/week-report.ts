import {
  apiDelete,
  apiGet,
  apiJsonPost,
  apiPut,
  apiPutWithParams,
} from '@/lib/em2-client'
import type { EM2Session } from '@/types'

export function dateFromWeek(
  year: number,
  week: number,
  dayOfWeek: number,
): Date {
  const jan4 = new Date(year, 0, 4)
  const dow = jan4.getDay() || 7
  const mondayW1 = new Date(year, 0, 4 - dow + 1)
  return new Date(
    mondayW1.getFullYear(),
    mondayW1.getMonth(),
    mondayW1.getDate() + (week - 1) * 7 + (dayOfWeek - 1),
  )
}

export function getISOYearWeek(date: Date = new Date()): {
  year: number
  week: number
} {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay() || 7
  const thursday = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + 4 - day,
  )
  const jan4 = new Date(thursday.getFullYear(), 0, 4)
  const jan4Day = jan4.getDay() || 7
  const mondayW1 = new Date(thursday.getFullYear(), 0, 4 - jan4Day + 1)
  const currentWeekMonday = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() - day + 1,
  )
  const week =
    1 +
    Math.round(
      (currentWeekMonday.getTime() - mondayW1.getTime()) / 86400000 / 7,
    )
  return { year: thursday.getFullYear(), week }
}

export function getISOWeeksInYear(year: number): number {
  return getISOYearWeek(new Date(year, 11, 28)).week
}

function assertValidISOWeek(year: number, week: number): void {
  const maxWeek = getISOWeeksInYear(year)
  if (week < 1 || week > maxWeek) {
    throw new Error(`无效周次: ${year} 年最多 ${maxWeek} 周，收到第 ${week} 周`)
  }
}

export interface WeekReportDayRow {
  type: 'this' | 'next'
  dayOfWeek: number
  datedate: string
  date: string
  schedule: string
}

function normalizeSchedules(
  schedules: Record<number, string> | undefined,
): Record<number, string> {
  if (!schedules) return {}
  const normalized: Record<number, string> = {}
  for (let day = 1; day <= 7; day++) {
    const raw = schedules[day]
    if (raw === undefined) continue
    normalized[day] = raw.trim()
  }
  return normalized
}

function pickSchedulesFromRows(
  rows: Array<Record<string, unknown>>,
): Record<number, string> {
  const schedules: Record<number, string> = {}

  for (const row of rows) {
    const rawDay = row.dayOfWeek
    const dayOfWeek =
      typeof rawDay === 'number'
        ? rawDay
        : typeof rawDay === 'string'
          ? Number(rawDay)
          : NaN

    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
      continue
    }

    const schedule = row.schedule
    if (typeof schedule === 'string') {
      schedules[dayOfWeek] = schedule
    }
  }

  return schedules
}

export function buildDayRows(
  year: number,
  week: number,
  type: 'this' | 'next',
  schedules: Record<number, string>,
): WeekReportDayRow[] {
  const dayNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const actualWeek = type === 'next' ? week + 1 : week

  const rows: WeekReportDayRow[] = []
  for (let dayOfWeek = 1; dayOfWeek <= 7; dayOfWeek++) {
    const schedule = schedules[dayOfWeek] ?? ''
    const d = dateFromWeek(year, actualWeek, dayOfWeek)
    const dateLabel = `${dayNames[dayOfWeek - 1]}/${d.getMonth() + 1}.${d.getDate()}`
    rows.push({
      type,
      dayOfWeek,
      datedate: d.toISOString(),
      date: dateLabel,
      schedule,
    })
  }

  return rows
}

export interface WeekReportInput {
  year?: number
  week?: number
  thisWeekSchedules?: Record<number, string>
  nextWeekSchedules?: Record<number, string>
  inheritLastWeekPlan?: boolean
  weekSummary?: string
  projectProgress?: string
}

export async function listWeekReports(
  session: EM2Session,
  page = 1,
  limit = 10,
) {
  return apiJsonPost(session, '/week/report/query', {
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
  return apiGet(session, `/week/report/${id}`)
}

export async function getWeekReportRows(session: EM2Session, reportId: string) {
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
) {
  const result = (await apiJsonPost(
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
  )) as { rows: Array<Record<string, unknown>> }
  return result.rows ?? []
}

async function getLastWeekModel(
  session: EM2Session,
  year: number,
  week: number,
  ownerId: string,
) {
  return apiGet(
    session,
    `/week/report/getLastWeekModel/${year}/${week}/${ownerId}`,
  )
}

async function getCurrentUser(session: EM2Session) {
  if (session.cachedUser) return session.cachedUser
  const user = await apiGet(session, '/user/currentuser')
  session.cachedUser = user
  return user
}

export async function createWeekReport(
  session: EM2Session,
  input: WeekReportInput,
) {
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
  const ownerRecord =
    owner && typeof owner === 'object' ? (owner as Record<string, unknown>) : {}
  const ownerId = typeof ownerRecord.id === 'string' ? ownerRecord.id : ''
  const lastWeekModel = ownerId
    ? ((await getLastWeekModel(session, year, week, ownerId)) as {
        model?: Record<string, unknown> | null
      })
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
) {
  const existing = (await getWeekReport(session, id)) as {
    model: Record<string, unknown>
  }
  const entity = existing.model

  const originalYear = entity.year as number
  const originalWeek = entity.week as number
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

  const year = entity.year as number
  const week = entity.week as number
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

  return apiPut(session, '/week/report', id, entity)
}

export async function deleteWeekReport(session: EM2Session, ids: string[]) {
  return apiDelete(session, '/week/report', ids)
}

export async function submitWeekReport(session: EM2Session, ids: string[]) {
  return apiPutWithParams(session, '/week/report/batch/audit/workflow', {
    id: ids.join(','),
    formCode: 'WeekReport',
  })
}
