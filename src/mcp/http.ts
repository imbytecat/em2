import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js'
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

type JsonRpcErrorResponse = Response

function normalizePath(path: string) {
  return path.startsWith('/') ? path : `/${path}`
}

function createJsonErrorResponse(status: number, message: string) {
  return Response.json(
    {
      jsonrpc: '2.0',
      error: { code: -32000, message },
      id: null,
    },
    { status },
  )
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

async function parseInitializeBody(request: Request) {
  let parsedBody: unknown

  try {
    parsedBody = await request.json()
  } catch (error) {
    return {
      ok: false as const,
      response: createJsonErrorResponse(
        400,
        `Invalid JSON body: ${error instanceof Error ? error.message : String(error)}`,
      ),
    }
  }

  if (!isInitializeRequest(parsedBody)) {
    return {
      ok: false as const,
      response: createJsonErrorResponse(
        400,
        'First request must be an initialize request or include a valid MCP session header.',
      ),
    }
  }

  return {
    ok: true as const,
    parsedBody,
  }
}

async function handleExistingSessionRequest(
  sessions: McpHttpSessions,
  sessionId: string,
  request: Request,
): Promise<Response> {
  const session = sessions.get(sessionId)
  if (!session) {
    return createJsonErrorResponse(404, 'Unknown MCP session')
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
): Promise<Response | JsonRpcErrorResponse> {
  if (request.method !== 'POST') {
    return createJsonErrorResponse(
      400,
      'Missing MCP session header. Start with an initialize POST request.',
    )
  }

  const initializeBody = await parseInitializeBody(request)
  if (!initializeBody.ok) {
    return initializeBody.response
  }

  const transport = createSessionTransport(sessions)
  const mcpServer = createMcpServer()

  await mcpServer.connect(transport)

  return transport.handleRequest(request, {
    parsedBody: initializeBody.parsedBody,
  })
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
