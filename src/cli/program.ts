import { Command, InvalidArgumentError, Option } from 'commander'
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
  parseSchedulesJson,
  parseWeek,
  parseYear,
  toWeekReportInput,
} from '@/app/week-report-input'
import { startMcpHttpServer } from '@/mcp/http'
import { startMcpStdioServer } from '@/mcp/stdio'
import { APP_BIN_NAME, APP_VERSION } from '@/shared/config/app'
import { loadWeekReportInputFile, mergeWeekReportInput } from './input'
import { printJson, printSuccess, runCommand } from './output'

interface WeekReportCommandOptions {
  input?: string
  year?: number
  week?: number
  thisWeekSchedules?: Record<number, string>
  nextWeekSchedules?: Record<number, string>
  inheritLastWeekPlan?: boolean
  weekSummary?: string
  projectProgress?: string
}

interface McpHttpCommandOptions {
  host: string
  port: number
  path: string
}

function parseInteger(value: string, label: string) {
  const parsed = Number(value)
  if (!Number.isInteger(parsed)) {
    throw new InvalidArgumentError(`${label} must be an integer`)
  }

  return parsed
}

function parseYearOption(value: string) {
  try {
    return parseYear(parseInteger(value, 'year'))
  } catch (error) {
    throw new InvalidArgumentError(
      error instanceof Error ? error.message : String(error),
    )
  }
}

function parseWeekOption(value: string) {
  try {
    return parseWeek(parseInteger(value, 'week'))
  } catch (error) {
    throw new InvalidArgumentError(
      error instanceof Error ? error.message : String(error),
    )
  }
}

function parsePositiveInteger(value: string, label: string) {
  const parsed = parseInteger(value, label)
  if (parsed <= 0) {
    throw new InvalidArgumentError(`${label} must be greater than 0`)
  }

  return parsed
}

function parseScheduleJsonOption(value: string | undefined) {
  try {
    return parseSchedulesJson(value)
  } catch (error) {
    throw new InvalidArgumentError(
      error instanceof Error ? error.message : String(error),
    )
  }
}

async function buildWeekReportInputFromOptions(
  options: WeekReportCommandOptions,
) {
  const fromFile = options.input
    ? await loadWeekReportInputFile(options.input)
    : {}

  return toWeekReportInput(
    mergeWeekReportInput(fromFile, {
      year: options.year,
      week: options.week,
      thisWeekSchedules: options.thisWeekSchedules,
      nextWeekSchedules: options.nextWeekSchedules,
      inheritLastWeekPlan: options.inheritLastWeekPlan,
      weekSummary: options.weekSummary,
      projectProgress: options.projectProgress,
    }),
  )
}

function addWeekReportOptions(
  command: Command,
  options: { includeInheritOption: boolean },
) {
  command
    .option('--input <file>', 'Read week report payload from a JSON file')
    .option('--year <year>', 'ISO year', parseYearOption)
    .option('--week <week>', 'ISO week number', parseWeekOption)
    .option(
      '--this-week-schedules <json>',
      'JSON object for current week schedules',
      parseScheduleJsonOption,
    )
    .option(
      '--next-week-schedules <json>',
      'JSON object for next week schedules',
      parseScheduleJsonOption,
    )
    .option('--week-summary <text>', 'Week summary text')
    .option('--project-progress <text>', 'Project progress text')

  if (options.includeInheritOption) {
    command.addOption(
      new Option(
        '--inherit-last-week-plan',
        'Inherit last week plan when creating',
      ).default(undefined),
    )
  }

  return command
}

export function createCliProgram() {
  const program = new Command()

  program
    .name(APP_BIN_NAME)
    .description('CLI for EM2 automation with optional MCP mode')
    .version(APP_VERSION)
    .showHelpAfterError()
    .showSuggestionAfterError()
    .addHelpText(
      'after',
      `
Examples:
  $ em2 auth login
  $ em2 week-report list --page 1 --limit 20
  $ em2 week-report get REPORT_ID
  $ em2 week-report create --input payload.json
  $ em2 mcp stdio
  $ em2 mcp http --host 127.0.0.1 --port 3000
`,
    )

  const auth = program.command('auth').description('Authentication commands')

  auth
    .command('login')
    .description('Login to EM2 and refresh cached session')
    .action(() =>
      runCommand(async () => {
        const result = await loginToEm2()
        printSuccess(`Logged in as ${result.username}`)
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
    .addHelpText(
      'after',
      `
Examples:
  $ em2 week-report list
  $ em2 week-report get REPORT_ID
  $ em2 week-report create --input payload.json
  $ em2 week-report update REPORT_ID --week-summary "补充说明"
`,
    )

  weekReport
    .command('list')
    .description('List week reports')
    .option(
      '--page <page>',
      'Page number',
      (value: string) => parsePositiveInteger(value, 'page'),
      1,
    )
    .option(
      '--limit <limit>',
      'Page size',
      (value: string) => parsePositiveInteger(value, 'limit'),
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

  addWeekReportOptions(
    weekReport.command('create').description('Create a week report'),
    { includeInheritOption: true },
  ).action((options: WeekReportCommandOptions) =>
    runCommand(async () => {
      printJson(
        await createWeekReportEntry(
          await buildWeekReportInputFromOptions(options),
        ),
      )
    }),
  )

  addWeekReportOptions(
    weekReport.command('update <id>').description('Update a week report'),
    { includeInheritOption: false },
  ).action((id: string, options: WeekReportCommandOptions) =>
    runCommand(async () => {
      await updateWeekReportEntry(
        id,
        await buildWeekReportInputFromOptions(options),
      )
      printSuccess(`Updated week report ${id}`)
    }),
  )

  weekReport
    .command('delete <ids...>')
    .description('Delete week reports')
    .action((ids: string[]) =>
      runCommand(async () => {
        await deleteWeekReportEntries(ids)
        printSuccess(`Deleted ${ids.length} week report(s)`)
      }),
    )

  weekReport
    .command('submit <ids...>')
    .description('Submit week reports')
    .action((ids: string[]) =>
      runCommand(async () => {
        await submitWeekReportEntries(ids)
        printSuccess(`Submitted ${ids.length} week report(s)`)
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
      (value: string) => parsePositiveInteger(value, 'port'),
      3000,
    )
    .option('--path <path>', 'HTTP endpoint path for MCP requests', '/mcp')
    .action((options: McpHttpCommandOptions) =>
      runCommand(() =>
        startMcpHttpServer({
          host: options.host,
          port: options.port,
          path: options.path,
        }),
      ),
    )

  return program
}
