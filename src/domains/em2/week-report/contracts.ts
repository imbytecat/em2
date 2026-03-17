import {
  getNumberProperty,
  getRecordProperty,
  getStringProperty,
  isRecord,
} from '@/shared/types/object'

// ── Raw API response types ────────────────────────────────

export interface EM2ApiResponse {
  status?: string
  errorMessage?: string
}

export interface WeekReportCreateResponse extends EM2ApiResponse {
  model?: { id: string; title: string; year: number; week: number }
}

export interface WeekReportListRow {
  id: string
  title: string
  year: number
  week: number
  startDate: number
  endDate: number
  auditor?: { audited?: boolean } | null
  creationDate?: number
  modificationDate?: number
}

export interface WeekReportListResponse {
  totalRows: number
  rows: WeekReportListRow[]
}

export interface WeekReportRow extends Record<string, unknown> {
  id?: string
  type?: 'this' | 'next'
  dayOfWeek?: number | string
  schedule?: string
  execution?: string
  date?: string
  datedate?: string | number
}

// ── Clean view types ──────────────────────────────────────

export interface DayView {
  schedule: string
  execution: string
}

export interface WeekReportItemView {
  id: string
  title: string
  year: number
  week: number
  startDate: string
  endDate: string
  status: '已审核' | '未审核'
  updatedAt: string
}

export interface WeekReportListView {
  total: number
  page: number
  limit: number
  items: WeekReportItemView[]
}

export interface WeekReportDetailView {
  id: string
  title: string
  year: number
  week: number
  startDate: string
  endDate: string
  status: '已审核' | '未审核'
  days: Record<string, DayView>
  updatedAt: string
}

export interface CreateResultView {
  id: string
  title: string
  year: number
  week: number
}

// ── Internal helpers ──────────────────────────────────────

function toDate(value: unknown): Date | null {
  if (typeof value === 'number') return new Date(value)
  if (typeof value === 'string') {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d
  }
  return null
}

function toISOLocal(value: unknown): string {
  const d = toDate(value)
  if (!d) return ''
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mi = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  const offset = -d.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  const oh = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0')
  const om = String(Math.abs(offset) % 60).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}${sign}${oh}:${om}`
}

function toISODate(value: unknown): string {
  const d = toDate(value)
  if (!d) return ''
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function rowsToDays(rows: WeekReportRow[]): Record<string, DayView> {
  const days: Record<string, DayView> = {}
  const thisRows = rows
    .filter((r) => r.type === 'this')
    .sort((a, b) => Number(a.dayOfWeek) - Number(b.dayOfWeek))

  for (const row of thisRows) {
    const raw = row.dayOfWeek
    const day =
      typeof raw === 'number'
        ? raw
        : typeof raw === 'string'
          ? Number(raw)
          : NaN
    if (!Number.isInteger(day) || day < 1 || day > 7) continue

    const schedule = row.schedule ?? ''
    const execution = row.execution ?? ''
    if (!schedule && !execution) continue

    days[String(day)] = { schedule, execution }
  }

  return days
}

// ── View builders ─────────────────────────────────────────

export function buildListView(
  response: WeekReportListResponse,
  page: number,
  limit: number,
): WeekReportListView {
  return {
    total: response.totalRows,
    page,
    limit,
    items: response.rows.map((row) => {
      const audited = row.auditor?.audited === true
      return {
        id: row.id,
        title: row.title,
        year: row.year,
        week: row.week,
        startDate: toISODate(row.startDate),
        endDate: toISODate(row.endDate),
        status: audited ? ('已审核' as const) : ('未审核' as const),
        updatedAt: toISOLocal(row.modificationDate ?? row.creationDate),
      }
    }),
  }
}

export function buildDetailView(
  detail: unknown,
  rows: WeekReportRow[],
): WeekReportDetailView {
  const record = isRecord(detail) ? detail : undefined
  const model = record ? getRecordProperty(record, 'model') : undefined

  const id = model ? (getStringProperty(model, 'id') ?? '') : ''
  const title = model ? (getStringProperty(model, 'title') ?? '') : ''
  const year = model ? (getNumberProperty(model, 'year') ?? 0) : 0
  const week = model ? (getNumberProperty(model, 'week') ?? 0) : 0
  const auditor = model ? getRecordProperty(model, 'auditor') : undefined
  const audited = auditor?.audited === true

  return {
    id,
    title,
    year,
    week,
    startDate: toISODate(model?.startDate),
    endDate: toISODate(model?.endDate),
    status: audited ? ('已审核' as const) : ('未审核' as const),
    days: rowsToDays(rows),
    updatedAt: toISOLocal(model?.modificationDate ?? model?.creationDate),
  }
}

export function buildCreateResultView(
  response: WeekReportCreateResponse,
): CreateResultView {
  return {
    id: response.model?.id ?? '',
    title: response.model?.title ?? '',
    year: response.model?.year ?? 0,
    week: response.model?.week ?? 0,
  }
}
