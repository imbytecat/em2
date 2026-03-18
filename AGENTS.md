# AGENTS.md

## Purpose
Repo-specific operating guide for coding agents working in this repository.

## Project Snapshot
`@imbytecat/em2` is a TypeScript CLI & MCP Server for EM2 weekly report automation.
It supports direct CLI usage plus MCP stdio/HTTP modes. Published to npm as `@imbytecat/em2`.
Development uses Bun; the npm package runs on any Node.js ≥ 20 runtime.

## Toolchain
- Dev runtime: Bun (pinned via `mise.toml`)
- Publish runtime: Node.js ≥ 20 (via `#!/usr/bin/env node`)
- Language: TypeScript, `type: "module"`, strict mode
- Bundler: tsdown (Rolldown-based), config in `tsdown.config.ts`
- Formatter/linter: Biome (`biome check --write .`)
- Typecheck: `tsc --noEmit`
- Test runner: `bun:test`
- MCP HTTP: Hono + `@hono/node-server` + `@hono/mcp`
- Captcha OCR: Tesseract.js (local, no paid services)

## Commands
```bash
# Lint + format (rewrites files!)
bun run check

# Typecheck
bun run typecheck

# Tests
bun test                                          # all tests
bun test tests/em2/week-report/service.test.ts    # single file
bun test --test-name-pattern "base64"             # by name

# CLI (dev — runs source directly via Bun)
bun src/cli.ts auth login
bun src/cli.ts week-report list
bun src/cli.ts week-report create --input payload.json

# MCP (dev)
bun run dev           # HTTP mode with --watch
bun run mcp:http      # HTTP mode (one-shot)

# Build
bun run build         # tsdown → dist/cli.mjs (single file, Node.js compatible)

# Publish
npm publish --access public   # @scope requires --access public
```

## Verification Order
1. `bun run check` (lint + format)
2. `bun run typecheck`
3. `bun test`

## Repository Layout
```text
src/
  cli.ts               # Entrypoint — keep thin (no shebang; tsdown injects it)
  cli/                  # Commander tree, CLI I/O
  app/                  # Session-aware operations bridging CLI/MCP → domains
    week-report-input.ts # External "days" format ↔ internal format conversion
  mcp/                  # Transport wiring only
    stdio.ts            #   StdioServerTransport (MCP SDK)
    http.ts             #   Hono + @hono/mcp StreamableHTTPTransport
  domains/em2/
    auth/               # Login, captcha (Tesseract.js OCR), crypto, session, HTTP client
    week-report/        # EM2 API contracts, payload shaping, service logic
    shared/             # Shared EM2 request helpers (ofetch-based)
  shared/
    config/             # App constants (incl. env-paths), env bootstrap
    mcp/                # MCP result helpers
    types/              # Type guards, EM2 session types
  tools/                # MCP tool registration — delegates to app operations
tests/                  # bun:test suites mirroring source areas
tsdown.config.ts        # Build config: ESM, node18, shebang, no code-splitting
```

## Captcha & OCR
- Captcha is 4-digit numeric, recognized locally via Tesseract.js (no external paid services).
- OCR model (`eng.traineddata`) auto-downloads from CDN on first run, cached via `env-paths` (`paths.cache`).
- Must `mkdir(paths.cache, { recursive: true })` before `createWorker` — Tesseract.js silently skips caching if the directory doesn't exist.
- Worker config: `OEM.DEFAULT`, `PSM.SINGLE_WORD`, whitelist `0123456789`.
- Failed recognition (not exactly 4 digits) throws and triggers `autoLogin` retry (up to `MAX_LOGIN_RETRIES`).

## Data Format — "days" API
CLI and MCP both use the same **per-day** format. Internal conversion to EM2's split format is handled by `daysInputToWeekReportInput()` in `src/app/week-report-input.ts`.

External (what users/AI see):
```json
{ "days": { "1": {"schedule": "周一安排", "execution": "周一完成"} } }
```
Internal (what EM2 API needs — never expose this):
```json
{ "thisWeekSchedules": {"1": "周一安排"}, "thisWeekExecutions": {"1": "周一完成"} }
```
- `weekSummary` and `projectProgress` are always empty strings — don't expose them.
- `nextWeekSchedules` and `inheritLastWeekPlan` are removed — don't add them back.
- Days 1–7 all valid (Mon–Sun), not just weekdays.

## Output Views
All API responses pass through **view builders** in `contracts.ts` before reaching CLI/MCP.
Raw EM2 responses (22KB+) are stripped to clean views (<1KB).
- CLI `list` defaults to table output; `--json` for JSON. CLI `get` always JSON.
- MCP tools always return JSON via `jsonTextResult()`.
- `get` supports `"latest"` as ID to fetch the most recent report.
- Don't expose raw EM2 model fields (owner, auditor object, formCode, etc.) in views.

## Architecture Boundaries
- `src/cli.ts` — bootstrap only, no logic.
- `src/cli/` — command definitions, argument parsing.
- `src/app/operations.ts` — bridge between CLI/MCP and domain services.
- `src/tools/` — MCP tool registration; call app operations, don't own logic.
- `src/domains/em2/week-report/service.ts` — EM2 API calls, row construction.
- `src/domains/em2/week-report/domain.ts` — pure date/row helpers, no I/O.
- `src/mcp/` — transport only (stdio/http). No business logic.

## Formatting and Imports
Biome is authoritative. Run `bun run check` after changes.
- Spaces (not tabs), LF, single quotes, no semicolons.
- `import type` for type-only imports (enforced by `verbatimModuleSyntax`).
- `@/...` aliases over relative paths (`@/app/...`, `@/domains/...`, `@/shared/...`).
- External imports first, then internal alias imports (Biome auto-sorts).
- No wildcard imports.

## Naming
- Files: `kebab-case`
- Functions/variables: `camelCase`
- Types/interfaces: `PascalCase`
- True constants: `UPPER_SNAKE_CASE`

## TypeScript
`tsconfig.json` is strict with `noUncheckedIndexedAccess` and `verbatimModuleSyntax`.
- No `any`. Use `unknown` at boundaries, then narrow with helpers from `src/shared/types/object.ts`.
- Keep domain-local types local unless reused across layers.

## Error Handling
- Throw `Error` with actionable user-facing messages.
- Normalize: `error instanceof Error ? error.message : String(error)`.
- MCP tools wrap via `handleToolAction` → `unknownErrorResult`.
- Don't silently swallow failures.

## HTTP and Session
- Use `createEM2Fetch(session)` — never raw `fetch`.
- Cookie handling is in request interceptors; don't bypass.
- All authenticated work goes through app operations → domain services.

## MCP Tool Design
- Validate inputs with Zod schemas.
- Keep schemas minimal — only expose what users actually need.
- Include a JSON **调用示例** in the tool `description` so AI agents know the exact format.
- Return results via `textResult()` / `jsonTextResult()` from `src/shared/mcp/result.ts`.

## Testing
- `bun:test`, files under `tests/**/*.test.ts`.
- Keep tests deterministic — no live network calls in unit tests.
- Use `mock.module(...)` to isolate dependencies.
- When testing modules that read env at import time, set `process.env` before import.

## Environment
- Env parsing in `src/shared/config/env.ts` via `@t3-oss/env-core` — don't use `process.env` elsewhere.
- `.env` variables: `EM2_BASE_URL` (has default), `EM2_USERNAME`, `EM2_PASSWORD`.
- No external captcha service credentials needed — OCR is fully local.

## Build & Publish Notes
- tsdown bundles `src/cli.ts` → single `dist/cli.mjs` with `#!/usr/bin/env node` shebang.
- All `node_modules` dependencies are externalized (npm installs them).
- `files` in package.json limits the npm tarball to `dist/` only.
- `prepublishOnly` runs `tsdown` automatically before `npm publish`.
- No Bun-specific APIs in source (`process.argv` not `Bun.argv`, Hono not `Bun.serve()`).

## Common Pitfalls
- `bun run check` rewrites files — don't assume it's read-only.
- No `bun run start` — doesn't exist.
- Don't bypass app/domain layers with one-off request code.
- Don't expose internal EM2 field names (`thisWeekSchedules`) in user-facing APIs.
- Don't add `weekSummary`/`projectProgress`/`nextWeekSchedules` back to MCP or CLI.
- Don't add `#!/usr/bin/env node` to source files — tsdown injects it via `banner`.
