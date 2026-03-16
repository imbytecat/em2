export function textResult(text: string) {
  return { content: [{ type: 'text' as const, text }] }
}

export function errorResult(msg: string) {
  return { content: [{ type: 'text' as const, text: msg }], isError: true }
}
