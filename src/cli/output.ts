import type {
  CreateResultView,
  WeekReportDetailView,
  WeekReportItemView,
  WeekReportListView,
} from '@/domains/em2/week-report/contracts'

export async function runCommand(action: () => Promise<void>) {
  try {
    await action()
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}

export function printJson(value: unknown) {
  console.log(JSON.stringify(value, null, 2))
}

function displayWidth(str: string): number {
  let width = 0
  for (const char of str) {
    const code = char.codePointAt(0) ?? 0
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff01 && code <= 0xff60) ||
      (code >= 0xfe30 && code <= 0xfe4f) ||
      (code >= 0x2e80 && code <= 0x2eff) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0x20000 && code <= 0x2a6df)
    ) {
      width += 2
    } else {
      width += 1
    }
  }
  return width
}

function padEnd(str: string, targetWidth: number): string {
  const diff = targetWidth - displayWidth(str)
  return diff > 0 ? str + ' '.repeat(diff) : str
}

interface Column {
  key: string
  header: string
}

function formatTable(
  columns: Column[],
  rows: Record<string, string>[],
): string {
  const widths = columns.map((col) => {
    const headerW = displayWidth(col.header)
    const maxDataW = rows.reduce(
      (max, row) => Math.max(max, displayWidth(row[col.key] ?? '')),
      0,
    )
    return Math.max(headerW, maxDataW)
  })

  const lines: string[] = []
  lines.push(
    columns.map((col, i) => padEnd(col.header, widths[i] ?? 0)).join('  '),
  )
  lines.push(widths.map((w) => '─'.repeat(w)).join('──'))
  for (const row of rows) {
    lines.push(
      columns
        .map((col, i) => padEnd(row[col.key] ?? '', widths[i] ?? 0))
        .join('  '),
    )
  }
  return lines.join('\n')
}

function shortDate(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
}

function shortDateTime(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mi = String(d.getMinutes()).padStart(2, '0')
  return `${mm}/${dd} ${hh}:${mi}`
}

function shortDateRange(startDate: string, endDate: string): string {
  const s = shortDate(startDate)
  const e = shortDate(endDate)
  if (!s && !e) return ''
  return `${s} ~ ${e}`
}

function itemToTableRow(item: WeekReportItemView): Record<string, string> {
  return {
    id: item.id,
    title: item.title,
    week: `${item.year}-W${String(item.week).padStart(2, '0')}`,
    dateRange: shortDateRange(item.startDate, item.endDate),
    status: item.status,
    updatedAt: shortDateTime(item.updatedAt),
  }
}

const listColumns: Column[] = [
  { key: 'id', header: 'ID' },
  { key: 'title', header: '标题' },
  { key: 'week', header: '周次' },
  { key: 'dateRange', header: '日期范围' },
  { key: 'status', header: '状态' },
  { key: 'updatedAt', header: '更新时间' },
]

export function printWeekReportList(view: WeekReportListView) {
  console.log(
    `共 ${view.total} 条（第 ${view.page} 页，每页 ${view.limit} 条）\n`,
  )
  if (view.items.length === 0) {
    console.log('（空）')
    return
  }
  console.log(formatTable(listColumns, view.items.map(itemToTableRow)))
}

const dayNames: Record<string, string> = {
  '1': '周一',
  '2': '周二',
  '3': '周三',
  '4': '周四',
  '5': '周五',
  '6': '周六',
  '7': '周日',
}

const detailDayColumns: Column[] = [
  { key: 'day', header: '星期' },
  { key: 'schedule', header: '工作安排' },
  { key: 'execution', header: '完成情况' },
]

export function printWeekReportDetail(view: WeekReportDetailView) {
  const weekLabel = `${view.year}-W${String(view.week).padStart(2, '0')}`
  const range = shortDateRange(view.startDate, view.endDate)
  const updated = shortDateTime(view.updatedAt)

  console.log(view.title)
  console.log(`ID: ${view.id}`)
  console.log(`${weekLabel}  ${range}  ${view.status}  更新于 ${updated}`)
  console.log()

  const dayKeys = Object.keys(view.days).sort()
  if (dayKeys.length === 0) {
    console.log('（无每日明细）')
    return
  }

  const rows = dayKeys.map((key) => {
    const entry = view.days[key]
    return {
      day: dayNames[key] ?? `Day${key}`,
      schedule: entry?.schedule ?? '',
      execution: entry?.execution ?? '',
    }
  })
  console.log(formatTable(detailDayColumns, rows))
}

export function printCreateResult(view: CreateResultView) {
  console.log(
    `✅ 创建成功  ${view.title}（${view.year}-W${String(view.week).padStart(2, '0')}）`,
  )
  console.log(`ID: ${view.id}`)
}
