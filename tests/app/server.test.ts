import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { isRecord } from '@/shared/types/object'

const originalEnv = { ...process.env }

describe('createServer', () => {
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
    const { createServer } = await import('@/app/server')

    const server = createServer()
    const registeredTools = Reflect.get(server, '_registeredTools')

    if (!isRecord(registeredTools)) {
      throw new Error('registered tools are unavailable')
    }

    expect(Object.keys(registeredTools)).toEqual([
      'em2_login',
      'em2_week_report_list',
      'em2_week_report_get',
      'em2_week_report_create',
      'em2_week_report_update',
      'em2_week_report_delete',
      'em2_week_report_submit',
    ])
  })
})
