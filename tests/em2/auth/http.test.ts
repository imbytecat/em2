import { afterEach, expect, mock, test } from 'bun:test'
import { createEM2Fetch } from '@/domains/em2/auth/http'
import { USER_AGENT } from '@/shared/config/app'
import type { EM2Session } from '@/shared/types/em2'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

test('createEM2Fetch uses a browser-like user agent and forwards cookies', async () => {
  let capturedHeaders: Headers | undefined

  const fetchMock = mock(
    async (_input: string | URL | Request, init?: RequestInit) => {
      capturedHeaders = new Headers(init?.headers)
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    },
  )
  globalThis.fetch = fetchMock as unknown as typeof fetch

  const session: EM2Session = {
    baseUrl: 'https://example.com',
    cookies: new Map([['SESSION', 'abc123']]),
    loggedIn: true,
  }

  const api = createEM2Fetch(session)
  await api('/week/report/query', { method: 'POST', body: '{}' })

  expect(USER_AGENT).toContain('Mozilla/5.0')
  expect(USER_AGENT).toContain('Chrome/145.0.0.0')
  expect(capturedHeaders?.get('user-agent')).toBe(USER_AGENT)
  expect(capturedHeaders?.get('cookie')).toBe('SESSION=abc123')
})
