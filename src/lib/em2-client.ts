import { MAX_LOGIN_RETRIES } from '../config/constants'
import type { CaptchaResult, EM2Session, LoginResult } from '../types'
import { solveCaptcha } from './captcha'
import { encryptPassword } from './crypto'
import { createEM2Fetch } from './http'
import { saveSession } from './session'

export { clearSession, loadSession, saveSession } from './session'

export async function isSessionAlive(session: EM2Session): Promise<boolean> {
  try {
    const api = createEM2Fetch(session)
    const res = await api.raw('/common/sys/config/get/companyLoginTitle')
    return res.status === 200
  } catch {
    return false
  }
}

export async function createSession(baseUrl: string): Promise<EM2Session> {
  const session: EM2Session = {
    baseUrl: baseUrl.replace(/\/+$/, ''),
    cookies: new Map(),
    loggedIn: false,
  }

  const api = createEM2Fetch(session)
  await api.raw('/login.html')

  return session
}

export async function getCaptcha(session: EM2Session): Promise<CaptchaResult> {
  const api = createEM2Fetch(session)
  const buffer = await api(`/validateCode.jpg?t=${Date.now()}`, {
    responseType: 'arrayBuffer',
  })

  const base64 = Buffer.from(buffer).toString('base64')

  return { imageBase64: base64, mimeType: 'image/jpeg', session }
}

export async function login(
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
      const captcha = await getCaptcha(session)
      const code = await solveCaptcha(
        captcha.imageBase64,
        cjyUser,
        cjyPass,
        cjySoftid,
      )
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

export async function apiGet(
  session: EM2Session,
  path: string,
): Promise<unknown> {
  const api = createEM2Fetch(session)
  return api(path, {
    headers: { Accept: 'application/json' },
  })
}

export async function apiPost(
  session: EM2Session,
  path: string,
  data: Record<string, string>,
): Promise<unknown> {
  const api = createEM2Fetch(session)
  return api(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams(data).toString(),
  })
}

export async function apiJsonPost(
  session: EM2Session,
  path: string,
  data: unknown,
): Promise<unknown> {
  const api = createEM2Fetch(session)
  return api(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(data),
  })
}

export async function apiPut(
  session: EM2Session,
  path: string,
  id: string,
  data: unknown,
): Promise<unknown> {
  const api = createEM2Fetch(session)
  return api(`${path}/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(data),
  })
}

export async function apiPutWithParams(
  session: EM2Session,
  path: string,
  params: Record<string, string>,
): Promise<unknown> {
  const api = createEM2Fetch(session)
  const qs = new URLSearchParams(params).toString()
  return api(`${path}?${qs}`, {
    method: 'PUT',
    headers: { Accept: 'application/json' },
  })
}

export async function apiDelete(
  session: EM2Session,
  path: string,
  ids: string[],
): Promise<unknown> {
  const api = createEM2Fetch(session)
  return api(`${path}/${ids.join(',')}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  })
}

async function getRootOrganId(
  session: EM2Session,
  username: string,
): Promise<string> {
  try {
    const api = createEM2Fetch(session)
    const data = await api<{ rootOrgan?: { id: string; name: string } }>(
      `/common/login/get/companys/${username}`,
    )
    return data.rootOrgan?.id ?? ''
  } catch (error) {
    console.error('Failed to get root organ ID:', error)
    return ''
  }
}
