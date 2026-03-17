import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { isRecord } from '@/shared/types/object'

const originalEnv = { ...process.env }

describe('createMcpServer', () => {
  beforeEach(() => {
    process.env = {
      ...originalEnv,
      EM2_USERNAME: 'user',
      EM2_PASSWORD: 'pass',
      CJY_USER: 'cjy-user',
      CJY_PASS: 'cjy-pass',
      CJY_SOFTID: 'cjy-softid',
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
      'em2.auth.login',
      'em2.week-report.list',
      'em2.week-report.get',
      'em2.week-report.create',
      'em2.week-report.update',
      'em2.week-report.delete',
      'em2.week-report.submit',
    ])
  })
})
