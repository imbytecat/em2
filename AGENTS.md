# AGENTS.md

## Purpose
Use this file as the repo-specific operating guide for coding agents working in `em2-cli`.
## Project Snapshot
`em2-cli` is a Bun + TypeScript CLI for EM2 automation.
It supports direct CLI usage plus MCP stdio and MCP HTTP modes.
The CLI is the main product; MCP is a transport layer over the same app and domain logic.
## Toolchain
- Runtime manager: `mise`
- Runtime: Bun (`mise.toml` pins `bun = "latest"`)
- Language: TypeScript with `type: "module"`
- Formatter/linter: Biome
- Typecheck: `tsc --noEmit`
- Test runner: `bun:test`
## Install
Run from repo root: `bun install`
## Commands
Use these exact commands from the repo root.
```bash
# CLI
bun run cli --help
bun src/cli.ts --help
bun run cli auth login
bun run cli auth status

# MCP
bun run dev
bun run dev:mcp
bun run mcp
bun run mcp:http -- --host 127.0.0.1 --port 3000

# Build / lint / typecheck
bun run build
bun run check
bun run typecheck

# Tests
bun test
bun test tests/em2/week-report/service.test.ts
bun test tests/em2/auth/crypto.test.ts
bun test tests/app/server.test.ts
bun test crypto
bun test --test-name-pattern "base64"
```
Important:
- There is no `start` script.
- `bun run check` runs `biome check --write .` and may rewrite files.
- `bun test` discovers tests under `tests/**/*.test.ts`.
- `bun run build` compiles `src/cli.ts` to `dist/em2`.
## Verification Expectations
Default verification order for code changes:
1. `bun run check`
2. `bun run typecheck`
3. `bun test`
For a narrow change, run the closest test first:
- `bun test tests/em2/auth/crypto.test.ts`
- `bun test tests/app/server.test.ts`
- `bun test tests/em2/week-report/service.test.ts`
- `bun test --test-name-pattern "env validation"`
## Repository Layout
```text
src/
  cli.ts               # Bun entrypoint; keep thin
  cli/                 # Commander command tree and CLI I/O helpers
  app/                 # Session-aware operations bridging CLI/MCP to domains
  mcp/                 # stdio/http transport wiring only
  domains/em2/
    auth/              # login, captcha, crypto, session persistence, HTTP client
    week-report/       # week-report contracts, payload shaping, service logic
    shared/            # shared EM2 request helpers
  shared/
    config/            # app constants and env bootstrap
    mcp/               # MCP result helpers
    types/             # shared type guards and EM2 types
  tools/               # MCP tool registration; delegate to app operations
tests/                 # bun:test suites roughly mirroring source areas
```
## Architecture Boundaries
- Keep `src/cli.ts` as a bootstrap entrypoint, not a logic dump.
- Keep command definitions and parsing in `src/cli/`.
- Keep `src/app/operations.ts` as the bridge between CLI/MCP layers and domain services.
- Keep `src/app/server.ts` thin; it should assemble MCP tools, not own business logic.
- Keep authenticated EM2 behavior in `src/domains/em2/auth/`.
- Keep week-report payload construction and parsing in `src/domains/em2/week-report/`.
- Keep MCP tool registration in `src/tools/`; tools should call app operations.
- Keep transport-specific concerns in `src/mcp/stdio.ts` and `src/mcp/http.ts`.
## Formatting and Imports
Biome is authoritative.
- Use spaces for indentation and LF line endings.
- Use single quotes in TypeScript files.
- Omit semicolons where Biome does.
- Let Biome organize imports.
- Prefer external imports first, then internal alias imports.
- Prefer `@/...` aliases over long relative paths.
- Use `import type` for type-only imports.
- Avoid wildcard imports.
Common aliases: `@/app/...`, `@/cli/...`, `@/domains/...`, `@/shared/...`, `@/tools/...`.
## Naming Conventions
- Files: kebab-case
- Functions and variables: camelCase
- Types and interfaces: PascalCase
- True constants: UPPER_SNAKE_CASE
## TypeScript Rules
`tsconfig.json` is strict. Respect the current settings and patterns.
- `strict: true`
- `noUncheckedIndexedAccess: true`
- `noImplicitOverride: true`
- `verbatimModuleSyntax: true`
- `moduleResolution: bundler`
- Do not introduce `any`.
- Prefer `unknown` at untyped boundaries, then narrow explicitly.
- Reuse helpers in `src/shared/types/object.ts` when parsing unknown payloads.
- Keep shared EM2 types in `src/shared/types/em2.ts`; keep domain-local types local unless reused.
- Use typed `ofetch` generics when the response shape is known.
## Error Handling
Follow existing repo patterns instead of inventing new ones.
- Normalize surfaced errors with `error instanceof Error ? error.message : String(error)`.
- Throw `Error` with actionable user-facing messages.
- Keep result handling aligned with shapes like `status` and `errorMessage`.
- Do not silently swallow important failures.
- Empty `catch {}` should stay rare and only be used for intentionally ignorable cases.
In practice, app operations throw actionable errors such as `创建失败: ...`, and MCP helpers convert unknown failures into printable responses.
## Environment and Config
- Define env parsing in `src/shared/config/env.ts`.
- Access runtime env through `env` from `src/shared/config/runtime.ts`.
- Avoid direct `process.env` access outside config bootstrap and tests.
- Reuse constants from `src/shared/config/app.ts`.
- Be careful in tests: importing runtime `env` triggers validation.
## HTTP, Session, and MCP Rules
- Use the existing EM2 request helpers instead of ad hoc request code.
- Use `createEM2Fetch(session)` from `src/domains/em2/auth/http.ts` rather than raw `fetch`.
- Preserve cookie handling through the existing request interceptors.
- Use `.raw()` only when you need headers or status.
- Be careful when editing `src/domains/em2/auth/client.ts` or `src/domains/em2/auth/http.ts`; they affect login and session persistence.
- Validate MCP tool inputs with `zod`.
- Route authenticated MCP work through app operations.
- Return MCP responses through helpers in `src/shared/mcp/result.ts`.
## Testing Conventions
- Use `bun:test`.
- Keep tests under `tests/**/*.test.ts`.
- Mirror source structure where practical.
- Keep tests deterministic; avoid live network dependencies.
- Use `mock.module(...)` when isolating domain or service dependencies.
- Prefer helper functions and table-driven cases for parsing and date logic.
- When testing modules that read env at import time, set `process.env` before the import.
## Local Instruction Files
Checked in this repo at the time of writing: `.cursor/rules/` not present, `.cursorrules` not present, `.github/copilot-instructions.md` not present.
If any of those files are added later, treat them as higher-priority supplements to this document.
## Common Pitfalls
- Do not invent a `bun run start` workflow.
- Do not bypass app/domain layers with one-off request code.
- Do not replace validated env access with direct `process.env` reads in runtime code.
- Do not assume `bun run check` is read-only.
- Do not leave business logic inside transport/bootstrap files.
