import { describe, expect, test } from 'bun:test'

function runCliHelp(args: string[]) {
  const result = Bun.spawnSync({
    cmd: ['bun', 'src/cli.ts', ...args],
    cwd: process.cwd(),
    stderr: 'pipe',
    stdout: 'pipe',
  })

  return {
    exitCode: result.exitCode,
    output:
      new TextDecoder().decode(result.stdout) +
      new TextDecoder().decode(result.stderr),
  }
}

describe('CLI command tree', () => {
  test('shows root help with examples', () => {
    const result = runCliHelp(['--help'])

    expect(result.exitCode).toBe(0)
    expect(result.output).toContain('Examples:')
    expect(result.output).toContain(
      'em2 week-report create --input payload.json',
    )
  })

  test('shows nested help for mcp stdio', () => {
    const result = runCliHelp(['mcp', 'stdio', '--help'])

    expect(result.exitCode).toBe(0)
    expect(result.output).toContain('Usage: em2 mcp stdio [options]')
    expect(result.output).toContain('Run the MCP server over stdio')
    expect(result.output).not.toContain('week-report submit')
  })

  test('shows group help for mcp', () => {
    const result = runCliHelp(['mcp', '--help'])

    expect(result.exitCode).toBe(0)
    expect(result.output).toContain('Usage: em2 mcp [options] [command]')
    expect(result.output).toContain('stdio')
    expect(result.output).toContain('http')
  })

  test('shows nested help for mcp http', () => {
    const result = runCliHelp(['mcp', 'http', '--help'])

    expect(result.exitCode).toBe(0)
    expect(result.output).toContain('Usage: em2 mcp http [options]')
    expect(result.output).toContain('--host <host>')
    expect(result.output).toContain('--port <port>')
    expect(result.output).not.toContain('--path <path>')
  })

  test('shows nested help for auth login', () => {
    const result = runCliHelp(['auth', 'login', '--help'])

    expect(result.exitCode).toBe(0)
    expect(result.output).toContain('Usage: em2 auth login [options]')
    expect(result.output).toContain('Login to EM2 and refresh cached session')
    expect(result.output).not.toContain('week-report submit')
  })

  test('shows group help for week-report', () => {
    const result = runCliHelp(['week-report', '--help'])

    expect(result.exitCode).toBe(0)
    expect(result.output).toContain(
      'Usage: em2 week-report [options] [command]',
    )
    expect(result.output).toContain('create [options]')
    expect(result.output).toContain('submit <ids...>')
  })

  test('shows file input support for week-report create', () => {
    const result = runCliHelp(['week-report', 'create', '--help'])

    expect(result.exitCode).toBe(0)
    expect(result.output).toContain('--input <file>')
    expect(result.output).toContain('--inherit-last-week-plan')
  })

  test('shows file input support for week-report update', () => {
    const result = runCliHelp(['week-report', 'update', '--help'])

    expect(result.exitCode).toBe(0)
    expect(result.output).toContain('--input <file>')
  })
})
