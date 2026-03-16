import type { EM2Session } from '@/shared/types/em2'

export interface LoginResult {
  success: boolean
  message: string
  session?: EM2Session
}

export interface ChaojiyingResult {
  err_no: number
  err_str: string
  pic_id: string
  pic_str: string
  md5: string
}
