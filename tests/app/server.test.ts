import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { isRecord } from '@/shared/types/object'

const originalEnv = { ...process.env }

describe('createMcpServer', () => {
  beforeEach(() => {
    process.env = {
      ...originalEnv,
      EM2_USERNAME: 'user',
      EM2_PASSWORD: 'pass',
    }
  })

  afterEach(() => {
    process.env = { ...originalEnv }
  })

  test('registers all expected EM2 MCP tools', async () => {
    const { createMcpServer } = await import('@/app/server')

    const server = createMcpServer()
    const registeredTools = Reflect.get(server, '_registeredTools')

    if (!isRecord(registeredTools)) {
      throw new Error('registered tools are unavailable')
    }

    expect(Object.keys(registeredTools)).toEqual([
      'em2_auth_login',
      'em2_week-report_list',
      'em2_week-report_get',
      'em2_week-report_create',
      'em2_week-report_update',
      'em2_week-report_delete',
      'em2_week-report_submit',
    ])
  })
})
