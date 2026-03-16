import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MAX_LOGIN_RETRIES, paths } from '@/config'
import type { EM2Session, LoginResult } from '@/types'
import { solveCaptcha } from './captcha'
import { encryptPassword } from './crypto'
import { createEM2Fetch } from './http'

export class SessionExpiredError extends Error {
  constructor() {
    super('Session expired')
    this.name = 'SessionExpiredError'
  }
}

const AUTH_ERROR_CODE = '7001'

async function requestWithAuth(
  session: EM2Session,
  path: string,
  options?: Record<string, unknown>,
): Promise<unknown> {
  const api = createEM2Fetch(session)
  const res = await api.raw(path, options)

  if (res.status === 302 || res.status === 401 || res.status === 403) {
    throw new SessionExpiredError()
  }

  const data = res._data
  if (data == null || data === '') {
    throw new SessionExpiredError()
  }
  if (
    typeof data === 'object' &&
    'errorCode' in data &&
    (data as Record<string, unknown>).errorCode === AUTH_ERROR_CODE
  ) {
    throw new SessionExpiredError()
  }

  return data
}

interface PersistedSession {
  baseUrl: string
  cookies: Record<string, string>
  username?: string
}

const SESSION_FILE = join(paths.data, 'session.json')

export function loadSession(): EM2Session | null {
  try {
    const raw = readFileSync(SESSION_FILE, 'utf-8')
    const persisted: PersistedSession = JSON.parse(raw)
    return {
      baseUrl: persisted.baseUrl,
      cookies: new Map(Object.entries(persisted.cookies)),
      loggedIn: true,
      username: persisted.username,
    }
  } catch {
    return null
  }
}

function saveSession(session: EM2Session): void {
  const persisted: PersistedSession = {
    baseUrl: session.baseUrl,
    cookies: Object.fromEntries(session.cookies),
    username: session.username,
  }
  mkdirSync(paths.data, { recursive: true })
  writeFileSync(SESSION_FILE, JSON.stringify(persisted, null, 2))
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
  const buffer = await api(`/validateCode.jpg?t=${Date.now()}`, {
    responseType: 'arrayBuffer',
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

export async function apiGet(
  session: EM2Session,
  path: string,
): Promise<unknown> {
  return requestWithAuth(session, path, {
    headers: { Accept: 'application/json' },
  })
}

export async function apiPost(
  session: EM2Session,
  path: string,
  data: Record<string, string>,
): Promise<unknown> {
  return requestWithAuth(session, path, {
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
  return requestWithAuth(session, path, {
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
  return requestWithAuth(session, `${path}/${id}`, {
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
  const qs = new URLSearchParams(params).toString()
  return requestWithAuth(session, `${path}?${qs}`, {
    method: 'PUT',
    headers: { Accept: 'application/json' },
  })
}

export async function apiDelete(
  session: EM2Session,
  path: string,
  ids: string[],
): Promise<unknown> {
  return requestWithAuth(session, `${path}/${ids.join(',')}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  })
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
