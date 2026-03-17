import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { createMcpServer } from '@/app/server'

interface StartMcpHttpServerOptions {
  host: string
  port: number
  path: string
}

interface McpHttpSession {
  transport: WebStandardStreamableHTTPServerTransport
}

type McpHttpSessions = Map<string, McpHttpSession>

function normalizePath(path: string) {
  return path.startsWith('/') ? path : `/${path}`
}

function createMetadataResponse(path: string) {
  return new Response(
    JSON.stringify({
      name: 'em2',
      protocol: 'mcp',
      transport: 'streamable-http',
      endpoint: path,
    }),
    {
      headers: { 'content-type': 'application/json; charset=utf-8' },
    },
  )
}

function createStopSignal() {
  let resolveStopped: (() => void) | undefined
  const stopped = new Promise<void>((resolve) => {
    resolveStopped = resolve
  })

  return {
    resolve: () => resolveStopped?.(),
    stopped,
  }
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
  const path = normalizePath(options.path)
  const stopSignal = createStopSignal()

  const server = Bun.serve({
    hostname: options.host,
    port: options.port,
    idleTimeout: 255,
    routes: {
      '/': createMetadataResponse(path),
    },
    fetch: async (request) => {
      const url = new URL(request.url)
      if (url.pathname !== path) {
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
    `MCP HTTP server listening on http://${options.host}:${options.port}${path}`,
  )

  const stop = () => {
    server.stop(true)
    sessions.clear()
    stopSignal.resolve()
  }

  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)

  await stopSignal.stopped
}
