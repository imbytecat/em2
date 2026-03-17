import { getCurrentSession, refreshLogin, withSession } from '@/app/session'
import { isSessionAlive } from '@/domains/em2/auth/client'
import {
  buildCreateResultView,
  buildDetailView,
  buildListView,
} from '@/domains/em2/week-report/contracts'
import type { WeekReportInput } from '@/domains/em2/week-report/domain'
import {
  createWeekReport,
  deleteWeekReport,
  getWeekReport,
  getWeekReportRows,
  listWeekReports,
  submitWeekReport,
  updateWeekReport,
} from '@/domains/em2/week-report/service'

export async function loginToEm2() {
  const currentSession = getCurrentSession()
  if (currentSession?.loggedIn && (await isSessionAlive(currentSession))) {
    return { username: currentSession.username, reusedSession: true }
  }
  const session = await refreshLogin()
  return { username: session.username, reusedSession: false }
}

export async function getEm2AuthStatus() {
  const currentSession = getCurrentSession()
  if (!currentSession?.loggedIn) {
    return { loggedIn: false, alive: false, username: undefined }
  }
  const alive = await isSessionAlive(currentSession)
  return { loggedIn: alive, alive, username: currentSession.username }
}

export async function listWeekReportSummaries(page = 1, limit = 10) {
  return withSession(async (session) => {
    const response = await listWeekReports(session, page, limit)
    return buildListView(response, page, limit)
  })
}

export async function getWeekReportDetail(id: string) {
  return withSession(async (session) => {
    let resolvedId = id
    if (resolvedId === 'latest') {
      const response = await listWeekReports(session, 1, 1)
      const first = response.rows[0]
      if (!first) throw new Error('没有找到任何周报')
      resolvedId = first.id
    }
    const detail = await getWeekReport(session, resolvedId)
    const rows = await getWeekReportRows(session, resolvedId)
    return buildDetailView(detail, rows)
  })
}

export async function createWeekReportEntry(input: WeekReportInput) {
  return withSession(async (session) => {
    const result = await createWeekReport(session, input)
    if (result.status !== 'success') {
      throw new Error(
        `创建失败: ${result.errorMessage ?? '未知错误'}。如果是补写往期周报，可能已超过服务端允许的时间窗口，尝试更近的周次。`,
      )
    }
    return buildCreateResultView(result)
  })
}

export async function updateWeekReportEntry(
  id: string,
  input: WeekReportInput,
) {
  return withSession(async (session) => {
    const result = await updateWeekReport(session, id, input)
    if (result.status === 'error') {
      throw new Error(`更新失败: ${result.errorMessage ?? '未知错误'}`)
    }
    return result
  })
}

export async function deleteWeekReportEntries(ids: string[]) {
  return withSession(async (session) => {
    const result = await deleteWeekReport(session, ids)
    if (result.status === 'error') {
      throw new Error(`删除失败: ${result.errorMessage ?? '未知错误'}`)
    }
    return result
  })
}

export async function submitWeekReportEntries(ids: string[]) {
  return withSession(async (session) => {
    const result = await submitWeekReport(session, ids)
    if (result.status === 'error') {
      throw new Error(`提交失败: ${result.errorMessage ?? '未知错误'}`)
    }
    return result
  })
}
