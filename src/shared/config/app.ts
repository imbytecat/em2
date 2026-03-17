import envPaths from 'env-paths'
import pkg from '@/../package.json'

export const APP_NAME = 'em2'
export const APP_VERSION = pkg.version
export const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36'

export const paths = envPaths(APP_NAME, { suffix: '' })

export const MAX_LOGIN_RETRIES = 3

export const CJY_API_URL = 'https://upload.chaojiying.net/Upload/Processing.php'
export const CJY_CODETYPE = '4004'
