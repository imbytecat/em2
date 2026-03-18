import { createWorker, PSM } from 'tesseract.js'

const CAPTCHA_LENGTH = 4

export async function solveCaptcha(imageBase64: string): Promise<string> {
  const imageBuffer = Buffer.from(imageBase64, 'base64')

  const worker = await createWorker('eng')

  try {
    await worker.setParameters({
      tessedit_char_whitelist: '0123456789',
      tessedit_pageseg_mode: PSM.SINGLE_WORD,
    })

    const {
      data: { text },
    } = await worker.recognize(imageBuffer)

    const code = text.replace(/\D/g, '')

    if (code.length !== CAPTCHA_LENGTH) {
      throw new Error(
        `验证码识别异常: 期望 ${CAPTCHA_LENGTH} 位数字，得到 "${code}"`,
      )
    }

    return code
  } finally {
    await worker.terminate()
  }
}
