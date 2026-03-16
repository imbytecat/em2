export interface EM2Session {
  baseUrl: string
  cookies: Map<string, string>
  loggedIn: boolean
  username?: string
  cachedUser?: unknown
}

export interface LoginResult {
  success: boolean
  message: string
  session?: EM2Session
}

export interface CaptchaResult {
  imageBase64: string
  mimeType: string
  session: EM2Session
}

export interface PersistedSession {
  baseUrl: string
  cookies: Record<string, string>
  username?: string
  savedAt: number
}

export interface ChaojiyingResult {
  err_no: number
  err_str: string
  pic_id: string
  pic_str: string
  md5: string
}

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
