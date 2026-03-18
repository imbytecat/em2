import type { EM2Session } from '@/shared/types/em2'

export interface LoginResult {
  success: boolean
  message: string
  session?: EM2Session
}
