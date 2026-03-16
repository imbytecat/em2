import type { EM2Session } from '@/types'
import {
  apiDelete,
  apiGet,
  apiJsonPost,
  apiPut,
  apiPutWithParams,
} from './em2-client'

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

function buildDayRows(
  year: number,
  week: number,
  type: 'this' | 'next',
  schedules: Record<number, string>,
): object[] {
  const dayNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const actualWeek = type === 'next' ? week + 1 : week

  return Array.from({ length: 7 }, (_, i) => {
    const dayOfWeek = i + 1
    const d = dateFromWeek(year, actualWeek, dayOfWeek)
    const dateLabel = `${dayNames[i]}/${d.getMonth() + 1}.${d.getDate()}`
    return {
      type,
      dayOfWeek,
      datedate: d.getTime(),
      date: dateLabel,
      schedule: schedules[dayOfWeek] ?? '',
    }
  })
}

export interface WeekReportInput {
  year?: number
  week?: number
  thisWeekSchedules?: Record<number, string>
  nextWeekSchedules?: Record<number, string>
  weekSummary?: string
  projectProgress?: string
}

export async function listWeekReports(
  session: EM2Session,
  page = 1,
  limit = 10,
) {
  return apiJsonPost(session, '/week/report/query', {
    gridtype: 'EXTJS',
    pagination: true,
    page,
    start: (page - 1) * limit,
    limit,
  })
}

async function getWeekReport(session: EM2Session, id: string) {
  return apiGet(session, `/week/report/${id}`)
}

async function getWeekReportRows(session: EM2Session, reportId: string) {
  const result = (await apiJsonPost(
    session,
    `/weekReportList/${reportId}/list/query`,
    { gridtype: 'EXTJS', pagination: false, page: 1, start: 0, limit: 200 },
  )) as { rows: Array<Record<string, unknown>> }
  return result.rows ?? []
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

  const startDate = dateFromWeek(year, week, 1)
  const endDate = dateFromWeek(year, week, 7)
  const nextMon = dateFromWeek(year, week + 1, 1)
  const plan = getISOYearWeek(nextMon)
  const planStartDate = nextMon
  const planEndDate = dateFromWeek(year, week + 1, 7)

  const owner = await getCurrentUser(session)

  const entity = {
    formCode: 'WeekReport',
    owner,
    visibleRangeType: 'PARENTS',
    visibleUsers: [],
    year,
    week,
    startDate: startDate.getTime(),
    endDate: endDate.getTime(),
    planYear: plan.year,
    planWeek: plan.week,
    planStartDate: planStartDate.getTime(),
    planEndDate: planEndDate.getTime(),
    title: `${year}年 - 第${week}周工作周报`,
    weekSummary: input.weekSummary ?? '',
    projectProgress: input.projectProgress ?? '',
    weekReportListThisStoreRows: {
      added: buildDayRows(year, week, 'this', input.thisWeekSchedules ?? {}),
      updated: [],
      removed: [],
    },
    weekReportListNextStoreRows: {
      added: buildDayRows(year, week, 'next', input.nextWeekSchedules ?? {}),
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
  const [existing, existingRows] = await Promise.all([
    getWeekReport(session, id) as Promise<{
      model: Record<string, unknown>
    }>,
    getWeekReportRows(session, id),
  ])
  const entity = existing.model

  if (input.year !== undefined) entity.year = input.year
  if (input.week !== undefined) entity.week = input.week
  if (input.weekSummary !== undefined) entity.weekSummary = input.weekSummary
  if (input.projectProgress !== undefined)
    entity.projectProgress = input.projectProgress

  const year = entity.year as number
  const week = entity.week as number
  const nextMon = dateFromWeek(year, week + 1, 1)
  const plan = getISOYearWeek(nextMon)

  entity.startDate = dateFromWeek(year, week, 1).getTime()
  entity.endDate = dateFromWeek(year, week, 7).getTime()
  entity.planYear = plan.year
  entity.planWeek = plan.week
  entity.planStartDate = nextMon.getTime()
  entity.planEndDate = dateFromWeek(year, week + 1, 7).getTime()
  entity.title = `${year}年 - 第${week}周工作周报`

  const oldThisRows = existingRows.filter((r) => r.type === 'this')
  const oldNextRows = existingRows.filter((r) => r.type === 'next')

  if (input.thisWeekSchedules) {
    entity.weekReportListThisStoreRows = {
      added: buildDayRows(year, week, 'this', input.thisWeekSchedules),
      updated: [],
      removed: oldThisRows,
    }
  }

  if (input.nextWeekSchedules) {
    entity.weekReportListNextStoreRows = {
      added: buildDayRows(year, week, 'next', input.nextWeekSchedules),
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
