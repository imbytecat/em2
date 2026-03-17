interface TextResultContent {
  type: 'text'
  text: string
}

export interface MCPResult {
  [key: string]: unknown
  content: TextResultContent[]
  isError?: boolean
}

export function textResult(text: string): MCPResult {
  return { content: [{ type: 'text', text }] }
}

export function jsonTextResult(value: unknown): MCPResult {
  return textResult(JSON.stringify(value, null, 2))
}

export function errorResult(msg: string): MCPResult {
  return { content: [{ type: 'text', text: msg }], isError: true }
}

export function unknownErrorResult(error: unknown): MCPResult {
  return errorResult(
    `❌ ${error instanceof Error ? error.message : String(error)}`,
  )
}
