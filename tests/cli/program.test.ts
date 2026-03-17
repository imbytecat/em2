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
    expect(result.output).toContain('em2 week-report list')
    expect(result.output).toContain('em2 week-report get latest')
  })

  test('shows nested help for mcp stdio', () => {
    const result = runCliHelp(['mcp', 'stdio', '--help'])

    expect(result.exitCode).toBe(0)
    expect(result.output).toContain('Usage: em2 mcp stdio [options]')
    expect(result.output).toContain('Run the MCP server over stdio')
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
  })

  test('shows group help for week-report', () => {
    const result = runCliHelp(['week-report', '--help'])

    expect(result.exitCode).toBe(0)
    expect(result.output).toContain(
      'Usage: em2 week-report [options] [command]',
    )
    expect(result.output).toContain('create')
    expect(result.output).toContain('submit <ids...>')
  })

  test('shows --json and --input options for week-report commands', () => {
    const list = runCliHelp(['week-report', 'list', '--help'])
    expect(list.exitCode).toBe(0)
    expect(list.output).toContain('--json')

    const create = runCliHelp(['week-report', 'create', '--help'])
    expect(create.exitCode).toBe(0)
    expect(create.output).toContain('--input <file>')
    expect(create.output).toContain('--year')
    expect(create.output).toContain('--week')

    const update = runCliHelp(['week-report', 'update', '--help'])
    expect(update.exitCode).toBe(0)
    expect(update.output).toContain('--input <file>')
  })

  test('shows latest support in get description', () => {
    const result = runCliHelp(['week-report', 'get', '--help'])
    expect(result.exitCode).toBe(0)
    expect(result.output).toContain('latest')
  })
})
