export interface EM2Session {
  baseUrl: string
  cookies: Map<string, string>
  loggedIn: boolean
  username?: string
  cachedUser?: Record<string, unknown>
}
