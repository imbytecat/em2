import { createEM2Fetch } from '@/domains/em2/auth/http'
import type { EM2Session } from '@/shared/types/em2'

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
  return requestWithAuth(session, path, {
    method: 'PUT',
    headers: { Accept: 'application/json' },
    query: params,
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
