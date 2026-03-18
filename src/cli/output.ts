import { Table } from 'console-table-printer'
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

const listColumns = [
  { name: 'id', title: 'ID', alignment: 'left' as const },
  { name: 'title', title: '标题', alignment: 'left' as const },
  { name: 'week', title: '周次', alignment: 'left' as const },
  { name: 'dateRange', title: '日期范围', alignment: 'left' as const },
  { name: 'status', title: '状态', alignment: 'left' as const },
  { name: 'updatedAt', title: '更新时间', alignment: 'left' as const },
]

export function printWeekReportList(view: WeekReportListView) {
  console.log(
    `共 ${view.total} 条（第 ${view.page} 页，每页 ${view.limit} 条）\n`,
  )
  if (view.items.length === 0) {
    console.log('（空）')
    return
  }
  const table = new Table({ columns: listColumns })
  table.addRows(view.items.map(itemToTableRow))
  table.printTable()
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

const detailDayColumns = [
  { name: 'day', title: '星期', alignment: 'left' as const },
  { name: 'schedule', title: '工作安排', alignment: 'left' as const },
  { name: 'execution', title: '完成情况', alignment: 'left' as const },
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
  const table = new Table({ columns: detailDayColumns })
  table.addRows(rows)
  table.printTable()
}

export function printCreateResult(view: CreateResultView) {
  console.log(
    `✅ 创建成功  ${view.title}（${view.year}-W${String(view.week).padStart(2, '0')}）`,
  )
  console.log(`ID: ${view.id}`)
}
