import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createMcpServer } from '@/app/server'

export async function startMcpStdioServer() {
  const server = createMcpServer()
  const transport = new StdioServerTransport()
  await server.connect(transport)
}
