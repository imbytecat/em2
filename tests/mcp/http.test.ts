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
  test('lets SDK reject missing sessions', async () => {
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
      ],
      cwd: process.cwd(),
      stderr: 'ignore',
      stdout: 'ignore',
    })
    processes.push(proc)

    const invalidSessionResponse = await waitFor(`http://127.0.0.1:${port}/mcp`)
    expect(invalidSessionResponse.status).toBe(406)
    expect(await invalidSessionResponse.json()).toMatchObject({
      error: {
        message: 'Not Acceptable: Client must accept text/event-stream',
      },
      id: null,
      jsonrpc: '2.0',
    })
  })
})
