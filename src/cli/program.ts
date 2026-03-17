import { Command } from 'commander'
import {
  createWeekReportEntry,
  deleteWeekReportEntries,
  getEm2AuthStatus,
  getWeekReportDetailById,
  listWeekReportSummaries,
  loginToEm2,
  submitWeekReportEntries,
  updateWeekReportEntry,
} from '@/app/operations'
import {
  daysInputToWeekReportInput,
  parseWeek,
  parseYear,
} from '@/app/week-report-input'
import { startMcpHttpServer } from '@/mcp/http'
import { startMcpStdioServer } from '@/mcp/stdio'
import { APP_NAME, APP_VERSION } from '@/shared/config/app'
import { loadDaysInputFile } from './input'
import { printJson, runCommand } from './output'

interface McpHttpCommandOptions {
  host: string
  port: number
}

function parsePositiveInteger(value: string, label: string) {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} must be a positive integer`)
  }
  return parsed
}

export function createCliProgram() {
  const program = new Command()

  program
    .name(APP_NAME)
    .description('CLI for EM2 automation with optional MCP mode')
    .version(APP_VERSION)
    .showHelpAfterError()
    .showSuggestionAfterError()
    .addHelpText(
      'after',
      `
Examples:
  $ em2 auth login
  $ em2 week-report list
  $ em2 week-report create --input payload.json
  $ em2 mcp stdio
`,
    )

  const auth = program.command('auth').description('Authentication commands')

  auth
    .command('login')
    .description('Login to EM2 and refresh cached session')
    .action(() =>
      runCommand(async () => {
        const result = await loginToEm2()
        console.log(`Logged in as ${result.username}`)
      }),
    )

  auth
    .command('status')
    .description('Show current cached session status')
    .action(() =>
      runCommand(async () => {
        printJson(await getEm2AuthStatus())
      }),
    )

  const weekReport = program
    .command('week-report')
    .description('Week report commands')

  weekReport
    .command('list')
    .description('List week reports')
    .option(
      '--page <page>',
      'Page number',
      (v: string) => parsePositiveInteger(v, 'page'),
      1,
    )
    .option(
      '--limit <limit>',
      'Page size',
      (v: string) => parsePositiveInteger(v, 'limit'),
      10,
    )
    .action((options: { page: number; limit: number }) =>
      runCommand(async () => {
        printJson(await listWeekReportSummaries(options.page, options.limit))
      }),
    )

  weekReport
    .command('get <id>')
    .description('Get one week report')
    .option('--without-rows', 'Exclude grouped rows from the output', false)
    .action((id: string, options: { withoutRows: boolean }) =>
      runCommand(async () => {
        printJson(await getWeekReportDetailById(id, !options.withoutRows))
      }),
    )

  weekReport
    .command('create')
    .description('Create a week report')
    .requiredOption('--input <file>', 'JSON file with days data')
    .option('--year <year>', 'ISO year', (v: string) => parseYear(Number(v)))
    .option('--week <week>', 'ISO week number', (v: string) =>
      parseWeek(Number(v)),
    )
    .action((options: { input: string; year?: number; week?: number }) =>
      runCommand(async () => {
        const daysInput = await loadDaysInputFile(options.input)
        if (options.year !== undefined) daysInput.year = options.year
        if (options.week !== undefined) daysInput.week = options.week
        printJson(
          await createWeekReportEntry(daysInputToWeekReportInput(daysInput)),
        )
      }),
    )

  weekReport
    .command('update <id>')
    .description('Update a week report')
    .requiredOption('--input <file>', 'JSON file with days data')
    .action((id: string, options: { input: string }) =>
      runCommand(async () => {
        const daysInput = await loadDaysInputFile(options.input)
        await updateWeekReportEntry(id, daysInputToWeekReportInput(daysInput))
        console.log(`Updated week report ${id}`)
      }),
    )

  weekReport
    .command('delete <ids...>')
    .description('Delete week reports')
    .action((ids: string[]) =>
      runCommand(async () => {
        await deleteWeekReportEntries(ids)
        console.log(`Deleted ${ids.length} week report(s)`)
      }),
    )

  weekReport
    .command('submit <ids...>')
    .description('Submit week reports')
    .action((ids: string[]) =>
      runCommand(async () => {
        await submitWeekReportEntries(ids)
        console.log(`Submitted ${ids.length} week report(s)`)
      }),
    )

  const mcp = program.command('mcp').description('MCP transport commands')

  mcp
    .command('stdio')
    .description('Run the MCP server over stdio')
    .action(() => runCommand(() => startMcpStdioServer()))

  mcp
    .command('http')
    .description('Run the MCP server over Streamable HTTP')
    .option('--host <host>', 'Host to bind the HTTP server to', '127.0.0.1')
    .option(
      '--port <port>',
      'Port to bind the HTTP server to',
      (v: string) => parsePositiveInteger(v, 'port'),
      3000,
    )
    .action((options: McpHttpCommandOptions) =>
      runCommand(() =>
        startMcpHttpServer({
          host: options.host,
          port: options.port,
        }),
      ),
    )

  return program
}
