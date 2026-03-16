#!/usr/bin/env bun
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  autoLogin,
  loadSession,
  isSessionAlive,
  apiGet,
  apiPost,
  type EM2Session,
} from "./em2-client";

const EM2_BASE_URL = process.env.EM2_BASE_URL || "https://ittcwx.gass.ac.cn:28443";
const EM2_USERNAME = process.env.EM2_USERNAME || "";
const EM2_PASSWORD = process.env.EM2_PASSWORD || "";
const CJY_USER = process.env.CJY_USER || "";
const CJY_PASS = process.env.CJY_PASS || "";
const CJY_SOFTID = process.env.CJY_SOFTID || "";

let currentSession: EM2Session | null = loadSession();

async function ensureLoggedIn(): Promise<{ session: EM2Session } | { error: string }> {
  if (currentSession?.loggedIn && (await isSessionAlive(currentSession))) {
    return { session: currentSession };
  }
  currentSession = null;

  if (!EM2_USERNAME || !EM2_PASSWORD)
    return { error: "未配置 EM2_USERNAME / EM2_PASSWORD 环境变量。" };
  if (!CJY_USER || !CJY_PASS || !CJY_SOFTID)
    return { error: "未配置 CJY_USER / CJY_PASS / CJY_SOFTID 环境变量（超级鹰验证码服务）。" };

  const result = await autoLogin(EM2_BASE_URL, EM2_USERNAME, EM2_PASSWORD, CJY_USER, CJY_PASS, CJY_SOFTID);
  if (result.success && result.session) {
    currentSession = result.session;
    return { session: currentSession };
  }
  return { error: result.message };
}

function errorResult(msg: string) {
  return { content: [{ type: "text" as const, text: msg }], isError: true };
}

const server = new McpServer({ name: "auto-em2", version: "0.1.0" });

server.tool(
  "em2_login",
  "登录 EM2 系统。自动处理验证码，无需手动输入。如果已有有效 session 则跳过登录。",
  {},
  async () => {
    try {
      const r = await ensureLoggedIn();
      if ("error" in r) return errorResult(`❌ ${r.error}`);
      return {
        content: [{
          type: "text" as const,
          text: `✅ 已登录 EM2（用户: ${r.session.username}）`,
        }],
      };
    } catch (error) {
      return errorResult(`登录异常: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
);

server.tool(
  "em2_api_request",
  "向 EM2 系统发送已认证的 API 请求。如果未登录会自动登录。",
  {
    method: z.enum(["GET", "POST"]).describe("HTTP 方法"),
    path: z.string().describe("API 路径，如 /common/sys/config/get/xxx"),
    data: z.record(z.string()).optional().describe("POST 请求的表单数据（键值对）"),
  },
  async ({ method, path, data }) => {
    try {
      const r = await ensureLoggedIn();
      if ("error" in r) return errorResult(`❌ ${r.error}`);

      const result = method === "GET"
        ? await apiGet(r.session, path)
        : await apiPost(r.session, path, data || {});

      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    } catch (error) {
      return errorResult(`API 请求失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
