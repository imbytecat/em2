import { StreamableHTTPTransport } from '@hono/mcp'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { createMcpServer } from '@/app/server'
import { APP_NAME } from '@/shared/config/app'

interface StartMcpHttpServerOptions {
  host: string
  port: number
}

export async function startMcpHttpServer(options: StartMcpHttpServerOptions) {
  const mcpServer = createMcpServer()
  const transport = new StreamableHTTPTransport()

  const app = new Hono()

  app.get('/', (c) =>
    c.json({
      name: APP_NAME,
      protocol: 'mcp',
      transport: 'streamable-http',
      endpoint: '/mcp',
    }),
  )

  app.all('/mcp', async (c) => {
    if (!mcpServer.isConnected()) {
      await mcpServer.connect(transport)
    }
    return transport.handleRequest(c)
  })

  let resolveStopped: (() => void) | undefined
  const stopped = new Promise<void>((resolve) => {
    resolveStopped = resolve
  })

  const server = serve({
    fetch: app.fetch,
    hostname: options.host,
    port: options.port,
  })

  console.log(
    `MCP HTTP server listening on http://${options.host}:${options.port}/mcp`,
  )

  const stop = () => {
    server.close()
    resolveStopped?.()
  }

  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)

  await stopped
}
