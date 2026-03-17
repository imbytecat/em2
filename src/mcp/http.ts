import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { createMcpServer } from '@/app/server'
import { APP_NAME } from '@/shared/config/app'

interface StartMcpHttpServerOptions {
  host: string
  port: number
}

interface McpHttpSession {
  transport: WebStandardStreamableHTTPServerTransport
}

type McpHttpSessions = Map<string, McpHttpSession>

const MCP_HTTP_PATH = '/mcp'

function createMetadataResponse() {
  return new Response(
    JSON.stringify({
      name: APP_NAME,
      protocol: 'mcp',
      transport: 'streamable-http',
      endpoint: MCP_HTTP_PATH,
    }),
    {
      headers: { 'content-type': 'application/json; charset=utf-8' },
    },
  )
}

async function handleExistingSessionRequest(
  sessions: McpHttpSessions,
  sessionId: string,
  request: Request,
): Promise<Response> {
  const session = sessions.get(sessionId)
  if (!session) {
    return Response.json(
      {
        jsonrpc: '2.0',
        error: { code: -32001, message: 'Session not found' },
        id: null,
      },
      { status: 404 },
    )
  }

  return session.transport.handleRequest(request)
}

function createSessionTransport(sessions: McpHttpSessions) {
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: () => crypto.randomUUID(),
    onsessioninitialized: (newSessionId) => {
      sessions.set(newSessionId, { transport })
    },
    onsessionclosed: (closedSessionId) => {
      sessions.delete(closedSessionId)
    },
  })

  transport.onclose = () => {
    if (transport.sessionId) {
      sessions.delete(transport.sessionId)
    }
  }

  return transport
}

async function handleInitializeRequest(
  sessions: McpHttpSessions,
  request: Request,
): Promise<Response> {
  const transport = createSessionTransport(sessions)
  const mcpServer = createMcpServer()

  await mcpServer.connect(transport)

  return transport.handleRequest(request)
}

export async function startMcpHttpServer(options: StartMcpHttpServerOptions) {
  const sessions: McpHttpSessions = new Map()
  let resolveStopped: (() => void) | undefined
  const stopped = new Promise<void>((resolve) => {
    resolveStopped = resolve
  })

  const server = Bun.serve({
    hostname: options.host,
    port: options.port,
    idleTimeout: 255,
    routes: {
      '/': createMetadataResponse(),
    },
    fetch: async (request) => {
      const url = new URL(request.url)
      if (url.pathname !== MCP_HTTP_PATH) {
        return new Response('Not Found', { status: 404 })
      }

      const sessionId = request.headers.get('mcp-session-id') ?? undefined

      if (sessionId) {
        return handleExistingSessionRequest(sessions, sessionId, request)
      }

      return handleInitializeRequest(sessions, request)
    },
  })

  console.log(
    `MCP HTTP server listening on http://${options.host}:${options.port}${MCP_HTTP_PATH}`,
  )

  const stop = () => {
    server.stop(true)
    sessions.clear()
    resolveStopped?.()
  }

  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)

  await stopped
}
