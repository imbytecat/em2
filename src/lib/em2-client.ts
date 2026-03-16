import { encryptPassword } from "./crypto";
import { solveCaptcha } from "./captcha";
import { loadSession, saveSession } from "./session";
import { createEM2Fetch } from "./http";
import { MAX_LOGIN_RETRIES } from "../config/constants";
import type { EM2Session, LoginResult, CaptchaResult } from "../types";

export { loadSession, saveSession, clearSession } from "./session";

export async function isSessionAlive(session: EM2Session): Promise<boolean> {
  try {
    const api = createEM2Fetch(session);
    const res = await api.raw("/common/sys/config/get/companyLoginTitle");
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

  const api = createEM2Fetch(session);
  await api.raw("/login.html");

  return session;
}

export async function getCaptcha(session: EM2Session): Promise<CaptchaResult> {
  const api = createEM2Fetch(session);
  const res = await api.raw(`/validateCode.jpg?t=${Date.now()}`);

  const buffer = await res.arrayBuffer();
  const base64 = Buffer.from(buffer).toString("base64");
  const contentType = res.headers.get("content-type") ?? "image/jpeg";

  return { imageBase64: base64, mimeType: contentType, session };
}

export async function login(
  session: EM2Session,
  username: string,
  password: string,
  captcha: string,
): Promise<LoginResult> {
  const encryptedPassword = encryptPassword(password);
  const companyId = await getRootOrganId(session, username);

  const body = new URLSearchParams({
    username,
    password: encryptedPassword,
    companyname: companyId,
    captcha,
  });

  const api = createEM2Fetch(session);
  const data = await api<{ status: string; errorMessage?: string }>(
    "/loginCheck",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    },
  );

  if (data.status === "success") {
    session.loggedIn = true;
    session.username = username;
    saveSession(session);
    return { success: true, message: "登录成功", session };
  }

  return {
    success: false,
    message: data.errorMessage ?? "登录失败（未知错误）",
  };
}

export async function autoLogin(
  baseUrl: string,
  username: string,
  password: string,
  cjyUser: string,
  cjyPass: string,
  cjySoftid: string,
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
  path: string,
): Promise<unknown> {
  const api = createEM2Fetch(session);
  return api(path, {
    headers: { Accept: "application/json" },
  });
}

export async function apiPost(
  session: EM2Session,
  path: string,
  data: Record<string, string>,
): Promise<unknown> {
  const api = createEM2Fetch(session);
  return api(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams(data).toString(),
  });
}

async function getRootOrganId(
  session: EM2Session,
  username: string,
): Promise<string> {
  try {
    const api = createEM2Fetch(session);
    const data = await api<{ rootOrgan?: { id: string; name: string } }>(
      `/common/login/get/companys/${username}`,
    );
    return data.rootOrgan?.id ?? "";
  } catch {
    return "";
  }
}
