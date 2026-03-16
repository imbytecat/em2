import { type $Fetch, ofetch } from 'ofetch'
import { USER_AGENT } from '@/shared/config/app'
import type { EM2Session } from '@/shared/types/em2'

function serializeCookies(cookies: Map<string, string>): string {
  return Array.from(cookies.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ')
}

function parseCookiesFromHeaders(
  headers: Headers,
  cookies: Map<string, string>,
): void {
  const setCookieHeaders = headers.getSetCookie?.() ?? []
  for (const header of setCookieHeaders) {
    const [nameValue] = header.split(';')
    if (!nameValue) continue
    const eqIndex = nameValue.indexOf('=')
    if (eqIndex > 0) {
      const name = nameValue.slice(0, eqIndex).trim()
      const value = nameValue.slice(eqIndex + 1).trim()
      cookies.set(name, value)
    }
  }
}

export function createEM2Fetch(session: EM2Session): $Fetch {
  return ofetch.create({
    baseURL: session.baseUrl,
    headers: { 'User-Agent': USER_AGENT },
    redirect: 'manual',
    retry: 0,

    onRequest({ options }) {
      if (session.cookies.size > 0) {
        options.headers.set('Cookie', serializeCookies(session.cookies))
      }
    },

    onResponse({ response }) {
      if (response.status === 302) return
      parseCookiesFromHeaders(response.headers, session.cookies)
    },
  })
}
