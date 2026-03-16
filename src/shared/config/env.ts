import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export function createAppEnv(runtimeEnv: Record<string, string | undefined>) {
  return createEnv({
    server: {
      EM2_BASE_URL: z.url().default('https://ittcwx.gass.ac.cn:28443'),
      EM2_USERNAME: z.string().min(1, 'EM2_USERNAME is required'),
      EM2_PASSWORD: z.string().min(1, 'EM2_PASSWORD is required'),
      CJY_USER: z.string().min(1, 'CJY_USER is required'),
      CJY_PASS: z.string().min(1, 'CJY_PASS is required'),
      CJY_SOFTID: z.string().min(1, 'CJY_SOFTID is required'),
    },
    runtimeEnv,
    emptyStringAsUndefined: true,
  })
}
