import { describe, expect, test } from 'bun:test'
import {
  errorResult,
  jsonTextResult,
  textResult,
  unknownErrorResult,
} from '@/shared/mcp/result'

describe('MCP result helpers', () => {
  test('formats plain text result', () => {
    expect(textResult('ok')).toEqual({
      content: [{ type: 'text', text: 'ok' }],
    })
  })

  test('formats JSON payload as text result', () => {
    expect(jsonTextResult({ ok: true })).toEqual({
      content: [{ type: 'text', text: JSON.stringify({ ok: true }, null, 2) }],
    })
  })

  test('formats explicit error result', () => {
    expect(errorResult('bad')).toEqual({
      content: [{ type: 'text', text: 'bad' }],
      isError: true,
    })
  })

  test('formats unknown errors consistently', () => {
    expect(unknownErrorResult(new Error('boom'))).toEqual({
      content: [{ type: 'text', text: '❌ boom' }],
      isError: true,
    })
  })
})
