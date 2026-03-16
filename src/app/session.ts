import { autoLogin } from '@/domains/em2/auth/client'
import { loadSession } from '@/domains/em2/auth/session-store'
import { SessionExpiredError } from '@/domains/em2/shared/request'
import { env } from '@/shared/config/runtime'
import type { EM2Session } from '@/shared/types/em2'
import { errorResult } from './result'

let currentSession: EM2Session | null = loadSession()

async function forceLogin(): Promise<EM2Session> {
  currentSession = null
  const result = await autoLogin(
    env.EM2_BASE_URL,
    env.EM2_USERNAME,
    env.EM2_PASSWORD,
    env.CJY_USER,
    env.CJY_PASS,
    env.CJY_SOFTID,
  )
  if (!result.success || !result.session) {
    throw new Error(result.message)
  }
  currentSession = result.session
  return currentSession
}

export function getCurrentSession() {
  return currentSession
}

export async function withSession<T>(
  fn: (session: EM2Session) => Promise<T>,
): Promise<T | ReturnType<typeof errorResult>> {
  try {
    if (!currentSession?.loggedIn) await forceLogin()
    const session = currentSession
    if (!session) {
      throw new Error('登录状态不可用，请重试')
    }
    try {
      return await fn(session)
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        const freshSession = await forceLogin()
        return await fn(freshSession)
      }
      throw error
    }
  } catch (error) {
    return errorResult(
      `❌ ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}

export async function refreshLogin() {
  return forceLogin()
}
