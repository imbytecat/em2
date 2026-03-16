import { encryptPassword } from "./crypto";
import { solveCaptcha } from "./captcha-solver";
import { join } from "path";
import { homedir } from "os";
import { readFileSync, writeFileSync, mkdirSync } from "fs";

const SESSION_DIR = join(homedir(), ".auto-em2");
const SESSION_FILE = join(SESSION_DIR, "session.json");

export interface EM2Session {
  baseUrl: string;
  cookies: Map<string, string>;
  loggedIn: boolean;
  username?: string;
}

export interface LoginResult {
  success: boolean;
  message: string;
  session?: EM2Session;
}

export interface CaptchaResult {
  imageBase64: string;
  mimeType: string;
  session: EM2Session;
}

interface PersistedSession {
  baseUrl: string;
  cookies: Record<string, string>;
  username?: string;
  savedAt: number;
}

export function loadSession(): EM2Session | null {
  try {
    const raw = readFileSync(SESSION_FILE, "utf-8");
    const persisted: PersistedSession = JSON.parse(raw);
    return {
      baseUrl: persisted.baseUrl,
      cookies: new Map(Object.entries(persisted.cookies)),
      loggedIn: true,
      username: persisted.username,
    };
  } catch {
    return null;
  }
}

export function saveSession(session: EM2Session): void {
  const persisted: PersistedSession = {
    baseUrl: session.baseUrl,
    cookies: Object.fromEntries(session.cookies),
    username: session.username,
    savedAt: Date.now(),
  };
  mkdirSync(SESSION_DIR, { recursive: true });
  writeFileSync(SESSION_FILE, JSON.stringify(persisted, null, 2));
}

export function clearSession(): void {
  try {
    writeFileSync(SESSION_FILE, "");
  } catch {}
}

export async function isSessionAlive(session: EM2Session): Promise<boolean> {
  try {
    const res = await fetch(`${session.baseUrl}/common/sys/config/get/companyLoginTitle`, {
      redirect: "manual",
      headers: {
        Cookie: serializeCookies(session),
        "User-Agent": "auto-em2/1.0",
      },
    });
    return res.status === 200;
  } catch {
    return false;
  }
}

export async function createSession(baseUrl: string): Promise<EM2Session> {
  const session: EM2Session = {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    cookies: new Map(),
    loggedIn: false,
  };

  const res = await fetch(`${session.baseUrl}/login.html`, {
    redirect: "manual",
    headers: { "User-Agent": "auto-em2/1.0" },
  });
  parseCookies(res, session);

  return session;
}

export async function getCaptcha(session: EM2Session): Promise<CaptchaResult> {
  const url = `${session.baseUrl}/validateCode.jpg?t=${Date.now()}`;
  const res = await fetch(url, {
    headers: {
      Cookie: serializeCookies(session),
      "User-Agent": "auto-em2/1.0",
    },
  });

  parseCookies(res, session);

  const buffer = await res.arrayBuffer();
  const base64 = Buffer.from(buffer).toString("base64");
  const contentType = res.headers.get("content-type") || "image/jpeg";

  return { imageBase64: base64, mimeType: contentType, session };
}

export async function login(
  session: EM2Session,
  username: string,
  password: string,
  captcha: string
): Promise<LoginResult> {
  const encryptedPassword = encryptPassword(password);
  const companyId = await getRootOrganId(session, username);

  const body = new URLSearchParams({
    username,
    password: encryptedPassword,
    companyname: companyId,
    captcha,
  });

  const res = await fetch(`${session.baseUrl}/loginCheck`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: serializeCookies(session),
      "User-Agent": "auto-em2/1.0",
    },
    body: body.toString(),
  });

  parseCookies(res, session);

  const data = (await res.json()) as {
    status: string;
    errorMessage?: string;
  };

  if (data.status === "success") {
    session.loggedIn = true;
    session.username = username;
    saveSession(session);
    return { success: true, message: "登录成功", session };
  }

  return {
    success: false,
    message: data.errorMessage || "登录失败（未知错误）",
  };
}

const MAX_LOGIN_RETRIES = 3;

export async function autoLogin(
  baseUrl: string,
  username: string,
  password: string,
  cjyUser: string,
  cjyPass: string,
  cjySoftid: string
): Promise<LoginResult> {
  for (let attempt = 1; attempt <= MAX_LOGIN_RETRIES; attempt++) {
    const session = await createSession(baseUrl);
    const captcha = await getCaptcha(session);
    const code = await solveCaptcha(captcha.imageBase64, cjyUser, cjyPass, cjySoftid);
    const result = await login(session, username, password, code);

    if (result.success) return result;
    if (attempt < MAX_LOGIN_RETRIES && result.message.includes("验证码")) continue;
    return result;
  }

  return { success: false, message: `连续 ${MAX_LOGIN_RETRIES} 次登录失败` };
}

export async function apiGet(
  session: EM2Session,
  path: string
): Promise<unknown> {
  const res = await fetch(`${session.baseUrl}${path}`, {
    headers: {
      Cookie: serializeCookies(session),
      "User-Agent": "auto-em2/1.0",
      Accept: "application/json",
    },
  });
  parseCookies(res, session);
  return res.json();
}

export async function apiPost(
  session: EM2Session,
  path: string,
  data: Record<string, string>
): Promise<unknown> {
  const res = await fetch(`${session.baseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: serializeCookies(session),
      "User-Agent": "auto-em2/1.0",
      Accept: "application/json",
    },
    body: new URLSearchParams(data).toString(),
  });
  parseCookies(res, session);
  return res.json();
}

async function getRootOrganId(
  session: EM2Session,
  username: string
): Promise<string> {
  try {
    const res = await fetch(
      `${session.baseUrl}/common/login/get/companys/${username}`,
      {
        headers: {
          Cookie: serializeCookies(session),
          "User-Agent": "auto-em2/1.0",
        },
      }
    );
    parseCookies(res, session);
    const data = (await res.json()) as {
      rootOrgan?: { id: string; name: string };
    };
    return data.rootOrgan?.id || "";
  } catch {
    return "";
  }
}

function parseCookies(res: Response, session: EM2Session): void {
  const setCookieHeaders = res.headers.getSetCookie?.() || [];
  for (const header of setCookieHeaders) {
    const [nameValue] = header.split(";");
    const eqIndex = nameValue.indexOf("=");
    if (eqIndex > 0) {
      const name = nameValue.slice(0, eqIndex).trim();
      const value = nameValue.slice(eqIndex + 1).trim();
      session.cookies.set(name, value);
    }
  }
}

function serializeCookies(session: EM2Session): string {
  return Array.from(session.cookies.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}
