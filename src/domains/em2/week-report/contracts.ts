import {
  getRecordProperty,
  getStringProperty,
  isRecord,
} from '@/shared/types/object'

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
  startDate: string
  endDate: string
  auditor?: { audited?: boolean } | null
  creationDate?: string
  modificationDate?: string
}

export interface WeekReportListResponse {
  totalRows: number
  rows: WeekReportListRow[]
}

export interface WeekReportSummaryRow {
  id: string
  title: string
  year: number
  week: number
  startDate: string
  endDate: string
  audited: boolean
  submitStatus: '已审核' | '未审核'
  creationDate?: string
  modificationDate?: string
}

export interface WeekReportListPayload {
  totalRows: number
  page: number
  limit: number
  rows: WeekReportSummaryRow[]
}

export interface WeekReportRow extends Record<string, unknown> {
  id?: string
  type?: 'this' | 'next'
  dayOfWeek?: number | string
  schedule?: string
  date?: string
  datedate?: string | number
}

export interface WeekReportAuditState {
  audited: boolean
  title?: string
}

export function buildWeekReportListPayload(
  response: WeekReportListResponse,
  page: number,
  limit: number,
): WeekReportListPayload {
  return {
    totalRows: response.totalRows,
    page,
    limit,
    rows: response.rows.map((row) => {
      const audited = row.auditor?.audited === true
      return {
        id: row.id,
        title: row.title,
        year: row.year,
        week: row.week,
        startDate: row.startDate,
        endDate: row.endDate,
        audited,
        submitStatus: audited ? '已审核' : '未审核',
        creationDate: row.creationDate,
        modificationDate: row.modificationDate,
      }
    }),
  }
}

export function buildWeekReportDetailPayload(
  detail: unknown,
  rows: WeekReportRow[],
) {
  const thisWeekRows = rows
    .filter((row) => row.type === 'this')
    .sort((left, right) => Number(left.dayOfWeek) - Number(right.dayOfWeek))
  const nextWeekRows = rows
    .filter((row) => row.type === 'next')
    .sort((left, right) => Number(left.dayOfWeek) - Number(right.dayOfWeek))
  const detailRecord = isRecord(detail) ? detail : null

  if (detailRecord) {
    return {
      ...detailRecord,
      thisWeekRows,
      nextWeekRows,
      rowsCount: {
        thisWeek: thisWeekRows.length,
        nextWeek: nextWeekRows.length,
      },
    }
  }

  return {
    detail,
    thisWeekRows,
    nextWeekRows,
    rowsCount: {
      thisWeek: thisWeekRows.length,
      nextWeek: nextWeekRows.length,
    },
  }
}

export function getWeekReportAuditState(detail: unknown): WeekReportAuditState {
  const detailRecord = isRecord(detail) ? detail : undefined
  const model = detailRecord
    ? getRecordProperty(detailRecord, 'model')
    : undefined
  const auditor = model ? getRecordProperty(model, 'auditor') : undefined
  return {
    audited: auditor?.audited === true,
    title: model ? getStringProperty(model, 'title') : undefined,
  }
}
