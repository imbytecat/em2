import type { EM2Session } from '../types'
import { apiDelete, apiGet, apiJsonPost, apiPut } from './em2-client'
import { createEM2Fetch } from './http'

function dateFromWeek(year: number, week: number, dayOfWeek: number): Date {
  const jan1 = new Date(year, 0, 1)
  const offset = (7 - jan1.getDay()) * 86400000
  const weekOffset = 7 * (week - 2) * 86400000
  const time = jan1.getTime() + offset + weekOffset + dayOfWeek * 86400000
  return new Date(time)
}

function getCurrentWeek(): number {
  const now = new Date()
  const jan1 = new Date(now.getFullYear(), 0, 1)
  const days = Math.round((now.valueOf() - jan1.valueOf()) / 86400000)
  return Math.ceil((days + (jan1.getDay() + 1 - 1)) / 7)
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

export async function getWeekReport(session: EM2Session, id: string) {
  return apiGet(session, `/week/report/${id}`)
}

async function getCurrentUser(session: EM2Session) {
  return apiGet(session, '/user/currentuser')
}

export async function createWeekReport(
  session: EM2Session,
  input: WeekReportInput,
) {
  const year = input.year ?? new Date().getFullYear()
  const week = input.week ?? getCurrentWeek()

  const startDate = dateFromWeek(year, week, 1)
  const endDate = dateFromWeek(year, week, 7)
  const planWeek = week + 1
  const planStartDate = dateFromWeek(year, planWeek, 1)
  const planEndDate = dateFromWeek(year, planWeek, 7)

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
    planYear: year,
    planWeek,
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
  const existing = (await getWeekReport(session, id)) as {
    model: Record<string, unknown>
  }
  const entity = existing.model

  if (input.year !== undefined) entity.year = input.year
  if (input.week !== undefined) entity.week = input.week
  if (input.weekSummary !== undefined) entity.weekSummary = input.weekSummary
  if (input.projectProgress !== undefined)
    entity.projectProgress = input.projectProgress

  const year = entity.year as number
  const week = entity.week as number

  entity.startDate = dateFromWeek(year, week, 1).getTime()
  entity.endDate = dateFromWeek(year, week, 7).getTime()
  entity.planYear = year
  entity.planWeek = week + 1
  entity.planStartDate = dateFromWeek(year, week + 1, 1).getTime()
  entity.planEndDate = dateFromWeek(year, week + 1, 7).getTime()
  entity.title = `${year}年 - 第${week}周工作周报`

  if (input.thisWeekSchedules) {
    entity.weekReportListThisStoreRows = {
      added: buildDayRows(year, week, 'this', input.thisWeekSchedules),
      updated: [],
      removed: [],
    }
  }

  if (input.nextWeekSchedules) {
    entity.weekReportListNextStoreRows = {
      added: buildDayRows(year, week, 'next', input.nextWeekSchedules),
      updated: [],
      removed: [],
    }
  }

  return apiPut(session, '/week/report', id, entity)
}

export async function deleteWeekReport(session: EM2Session, ids: string[]) {
  return apiDelete(session, '/week/report', ids)
}

export async function submitWeekReport(session: EM2Session, ids: string[]) {
  const api = createEM2Fetch(session)
  const params = new URLSearchParams()
  params.set('id', ids.join(','))
  params.set('formCode', 'WeekReport')
  return api(`/week/report/batch/audit/workflow?${params}`, {
    method: 'PUT',
    headers: { Accept: 'application/json' },
  })
}
