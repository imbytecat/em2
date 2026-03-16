import { createEnv } from '@t3-oss/env-core'
import envPaths from 'env-paths'
import { z } from 'zod'
import pkg from '../package.json'

export const APP_NAME = pkg.name
export const APP_VERSION = pkg.version
export const USER_AGENT = `${APP_NAME}/${APP_VERSION}`

export const paths = envPaths(APP_NAME, { suffix: '' })

export const MAX_LOGIN_RETRIES = 3

export const CJY_API_URL = 'https://upload.chaojiying.net/Upload/Processing.php'
export const CJY_CODETYPE = '4004'

export const env = createEnv({
  server: {
    EM2_BASE_URL: z.url().default('https://ittcwx.gass.ac.cn:28443'),
    EM2_USERNAME: z.string().min(1, 'EM2_USERNAME is required'),
    EM2_PASSWORD: z.string().min(1, 'EM2_PASSWORD is required'),
    CJY_USER: z.string().min(1, 'CJY_USER is required'),
    CJY_PASS: z.string().min(1, 'CJY_PASS is required'),
    CJY_SOFTID: z.string().min(1, 'CJY_SOFTID is required'),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
})
