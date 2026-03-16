import { MAX_LOGIN_RETRIES } from '@/shared/config/app'
import type { EM2Session } from '@/shared/types/em2'
import { solveCaptcha } from './captcha'
import type { LoginResult } from './contracts'
import { encryptPassword } from './crypto'
import { createEM2Fetch } from './http'
import { saveSession } from './session-store'

async function createSession(baseUrl: string): Promise<EM2Session> {
  const session: EM2Session = {
    baseUrl: baseUrl.replace(/\/+$/, ''),
    cookies: new Map(),
    loggedIn: false,
  }
  const api = createEM2Fetch(session)
  await api.raw('/login.html')
  return session
}

async function getCaptcha(session: EM2Session): Promise<string> {
  const api = createEM2Fetch(session)
  const buffer = await api('/validateCode.jpg', {
    responseType: 'arrayBuffer',
    query: { t: Date.now() },
  })
  return Buffer.from(buffer).toString('base64')
}

async function login(
  session: EM2Session,
  username: string,
  password: string,
  captcha: string,
): Promise<LoginResult> {
  const encryptedPassword = encryptPassword(password)
  const companyId = await getRootOrganId(session, username)

  const body = new URLSearchParams({
    username,
    password: encryptedPassword,
    companyname: companyId,
    captcha,
  })

  const api = createEM2Fetch(session)
  const data = await api<{ status: string; errorMessage?: string }>(
    '/loginCheck',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    },
  )

  if (data.status === 'success') {
    session.loggedIn = true
    session.username = username
    saveSession(session)
    return { success: true, message: '登录成功', session }
  }

  return {
    success: false,
    message: data.errorMessage ?? '登录失败（未知错误）',
  }
}

export async function autoLogin(
  baseUrl: string,
  username: string,
  password: string,
  cjyUser: string,
  cjyPass: string,
  cjySoftid: string,
): Promise<LoginResult> {
  let lastError = ''
  for (let attempt = 1; attempt <= MAX_LOGIN_RETRIES; attempt++) {
    try {
      const session = await createSession(baseUrl)
      const imageBase64 = await getCaptcha(session)
      const code = await solveCaptcha(imageBase64, cjyUser, cjyPass, cjySoftid)
      const result = await login(session, username, password, code)

      if (result.success) return result
      lastError = result.message
      if (!result.message.includes('验证码')) return result
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      if (attempt === MAX_LOGIN_RETRIES) {
        return { success: false, message: `登录失败: ${lastError}` }
      }
    }
  }

  return {
    success: false,
    message: `连续 ${MAX_LOGIN_RETRIES} 次登录失败: ${lastError}`,
  }
}

export async function isSessionAlive(session: EM2Session): Promise<boolean> {
  try {
    const api = createEM2Fetch(session)
    const res = await api.raw('/user/currentuser')
    return res.ok
  } catch {
    return false
  }
}

async function getRootOrganId(
  session: EM2Session,
  username: string,
): Promise<string> {
  const api = createEM2Fetch(session)
  const data = await api<{ rootOrgan?: { id: string; name: string } }>(
    `/common/login/get/companys/${username}`,
  )
  return data.rootOrgan?.id ?? ''
}
