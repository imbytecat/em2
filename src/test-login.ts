#!/usr/bin/env bun
import { autoLogin, isSessionAlive } from "./em2-client";

const BASE_URL = process.env.EM2_BASE_URL || "https://ittcwx.gass.ac.cn:28443";
const EM2_USERNAME = process.env.EM2_USERNAME!;
const EM2_PASSWORD = process.env.EM2_PASSWORD!;
const CJY_USER = process.env.CJY_USER!;
const CJY_PASS = process.env.CJY_PASS!;
const CJY_SOFTID = process.env.CJY_SOFTID!;

if (!EM2_USERNAME || !EM2_PASSWORD || !CJY_USER || !CJY_PASS || !CJY_SOFTID) {
  console.error("Missing env vars. Copy .env.example to .env and fill in values.");
  process.exit(1);
}

async function main() {
  console.log("Auto-login with 超级鹰 captcha solving...\n");

  const result = await autoLogin(BASE_URL, EM2_USERNAME, EM2_PASSWORD, CJY_USER, CJY_PASS, CJY_SOFTID);

  if (result.success && result.session) {
    console.log("✅ LOGIN SUCCESS");
    console.log(`   User: ${result.session.username}`);
    console.log(`   Cookies: ${JSON.stringify(Object.fromEntries(result.session.cookies))}`);

    const alive = await isSessionAlive(result.session);
    console.log(`   Session alive check: ${alive}`);
  } else {
    console.log(`❌ LOGIN FAILED: ${result.message}`);
  }
}

main().catch(console.error);
