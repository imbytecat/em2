import { afterEach, describe, expect, test } from 'bun:test'

const processes: Array<ReturnType<typeof Bun.spawn>> = []

afterEach(async () => {
  await Promise.all(
    processes.splice(0).map(async (proc) => {
      proc.kill('SIGKILL')
      await proc.exited
    }),
  )
})

async function waitFor(url: string, timeoutMs = 5000) {
  const start = Date.now()

  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url)
      return response
    } catch {
      await Bun.sleep(100)
    }
  }

  throw new Error(`Timed out waiting for ${url}`)
}

describe('MCP HTTP transport', () => {
  test('serves endpoint metadata and rejects missing sessions', async () => {
    const port = 3027
    const proc = Bun.spawn({
      cmd: [
        'bun',
        'src/cli.ts',
        'mcp',
        'http',
        '--host',
        '127.0.0.1',
        '--port',
        String(port),
        '--path',
        '/mcp',
      ],
      cwd: process.cwd(),
      stderr: 'ignore',
      stdout: 'ignore',
    })
    processes.push(proc)

    const rootResponse = await waitFor(`http://127.0.0.1:${port}/`)
    expect(rootResponse.status).toBe(200)
    expect(await rootResponse.json()).toEqual({
      name: 'em2',
      protocol: 'mcp',
      transport: 'streamable-http',
      endpoint: '/mcp',
    })

    const invalidSessionResponse = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: 'GET',
    })
    expect(invalidSessionResponse.status).toBe(400)
    expect(await invalidSessionResponse.json()).toMatchObject({
      error: {
        message:
          'Missing MCP session header. Start with an initialize POST request.',
      },
      id: null,
      jsonrpc: '2.0',
    })
  })
})
