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

function throwIfAuthError(data: unknown): void {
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
    const res = await api.raw('/user/currentuser', { retry: 0 })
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
  const api = createEM2Fetch(session)
  const data = await api(path, {
    headers: { Accept: 'application/json' },
  })
  throwIfAuthError(data)
  return data
}

export async function apiPost(
  session: EM2Session,
  path: string,
  data: Record<string, string>,
): Promise<unknown> {
  const api = createEM2Fetch(session)
  const result = await api(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams(data).toString(),
  })
  throwIfAuthError(result)
  return result
}

export async function apiJsonPost(
  session: EM2Session,
  path: string,
  data: unknown,
): Promise<unknown> {
  const api = createEM2Fetch(session)
  const result = await api(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(data),
  })
  throwIfAuthError(result)
  return result
}

export async function apiPut(
  session: EM2Session,
  path: string,
  id: string,
  data: unknown,
): Promise<unknown> {
  const api = createEM2Fetch(session)
  const result = await api(`${path}/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(data),
  })
  throwIfAuthError(result)
  return result
}

export async function apiPutWithParams(
  session: EM2Session,
  path: string,
  params: Record<string, string>,
): Promise<unknown> {
  const api = createEM2Fetch(session)
  const qs = new URLSearchParams(params).toString()
  const result = await api(`${path}?${qs}`, {
    method: 'PUT',
    headers: { Accept: 'application/json' },
  })
  throwIfAuthError(result)
  return result
}

export async function apiDelete(
  session: EM2Session,
  path: string,
  ids: string[],
): Promise<unknown> {
  const api = createEM2Fetch(session)
  const result = await api(`${path}/${ids.join(',')}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  })
  throwIfAuthError(result)
  return result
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
