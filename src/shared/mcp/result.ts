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

export function errorResult(msg: string): MCPResult {
  return { content: [{ type: 'text', text: msg }], isError: true }
}
