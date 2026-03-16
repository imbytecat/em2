import { ofetch } from 'ofetch'
import { CJY_API_URL, CJY_CODETYPE } from '@/shared/config/app'
import type { ChaojiyingResult } from './contracts'

export async function solveCaptcha(
  imageBase64: string,
  user: string,
  pass: string,
  softid: string,
): Promise<string> {
  const body = new URLSearchParams({
    user,
    pass,
    softid,
    codetype: CJY_CODETYPE,
    file_base64: imageBase64,
  })

  const data = await ofetch<ChaojiyingResult>(CJY_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    timeout: 30_000,
  })

  if (data.err_no !== 0) {
    throw new Error(`超级鹰识别失败: ${data.err_str} (code: ${data.err_no})`)
  }

  return data.pic_str
}
