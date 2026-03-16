import envPaths from "env-paths";

export const APP_NAME = "auto-em2";
export const APP_VERSION = "0.1.0";
export const USER_AGENT = `${APP_NAME}/${APP_VERSION}`;

export const paths = envPaths(APP_NAME, { suffix: "" });

export const MAX_LOGIN_RETRIES = 3;

export const CJY_API_URL =
  "https://upload.chaojiying.net/Upload/Processing.php";
export const CJY_CODETYPE = "4004";
