import { createEM2Fetch } from '@/domains/em2/auth/http'
import type { EM2Session } from '@/shared/types/em2'
import { isRecord } from '@/shared/types/object'

export class SessionExpiredError extends Error {
  constructor() {
    super('Session expired')
    this.name = 'SessionExpiredError'
  }
}

const AUTH_ERROR_CODE = '7001'

async function requestWithAuth<T>(
  session: EM2Session,
  path: string,
  options?: Record<string, unknown>,
): Promise<T> {
  const api = createEM2Fetch(session)
  const res = await api.raw(path, options)

  if (res.status === 302 || res.status === 401 || res.status === 403) {
    throw new SessionExpiredError()
  }

  const data = res._data
  if (data == null || data === '') {
    throw new SessionExpiredError()
  }
  if (isRecord(data) && data.errorCode === AUTH_ERROR_CODE) {
    throw new SessionExpiredError()
  }

  return data
}

export async function apiGet<T>(session: EM2Session, path: string): Promise<T> {
  return requestWithAuth(session, path, {
    headers: { Accept: 'application/json' },
  })
}

export async function apiPost<T>(
  session: EM2Session,
  path: string,
  data: Record<string, string>,
): Promise<T> {
  return requestWithAuth(session, path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams(data).toString(),
  })
}

export async function apiJsonPost<T>(
  session: EM2Session,
  path: string,
  data: unknown,
): Promise<T> {
  return requestWithAuth(session, path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
      Accept: 'application/json, text/plain, */*',
    },
    body: JSON.stringify(data),
  })
}

export async function apiPut<T>(
  session: EM2Session,
  path: string,
  id: string,
  data: unknown,
): Promise<T> {
  return requestWithAuth(session, `${path}/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
      Accept: 'application/json, text/plain, */*',
    },
    body: JSON.stringify(data),
  })
}

export async function apiPutWithParams<T>(
  session: EM2Session,
  path: string,
  params: Record<string, string | string[]>,
): Promise<T> {
  return requestWithAuth(session, path, {
    method: 'PUT',
    headers: { Accept: 'application/json' },
    query: params,
  })
}

export async function apiDelete<T>(
  session: EM2Session,
  path: string,
  params: Record<string, string | string[]>,
  data: unknown = {},
): Promise<T> {
  return requestWithAuth(session, path, {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'text/plain;charset=UTF-8',
    },
    query: params,
    body: JSON.stringify(data),
  })
}
