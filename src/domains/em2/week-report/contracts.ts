export interface EM2ApiResponse {
  status?: string
  errorMessage?: string
}

export interface WeekReportCreateResponse extends EM2ApiResponse {
  model?: { id: string; title: string; year: number; week: number }
}

export interface WeekReportListResponse {
  totalRows: number
  rows: Record<string, unknown>[]
}
