import envPaths from 'env-paths'
import pkg from '@/../package.json'

export const APP_PACKAGE_NAME = pkg.name
export const APP_DISPLAY_NAME = 'em2'
export const APP_BIN_NAME = 'em2'
export const APP_STORAGE_NAME = 'em2'
export const APP_NAME = APP_DISPLAY_NAME
export const APP_VERSION = pkg.version
export const USER_AGENT = `${APP_NAME}/${APP_VERSION}`

export const paths = envPaths(APP_STORAGE_NAME, { suffix: '' })

export const MAX_LOGIN_RETRIES = 3

export const CJY_API_URL = 'https://upload.chaojiying.net/Upload/Processing.php'
export const CJY_CODETYPE = '4004'
