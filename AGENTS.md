# AGENTS.md

## Purpose
Use this file as the repo-specific guide for coding agents working in `em2-cli`.

## Project Overview
`em2-cli` is a Bun + TypeScript CLI for EM2 automation.
It supports direct CLI commands, MCP stdio mode, MCP HTTP mode, encrypted login, captcha solving, and persisted EM2 sessions.
The CLI is the main product; MCP is an adapter over the same app/domain logic.

## Toolchain
- Runtime manager: `mise`
- Runtime: Bun (`mise.toml` uses `bun = "latest"`)
- Language: TypeScript with `type: "module"`
- Formatter/linter: Biome
- Typecheck: `tsc --noEmit`
- Test runner: `bun:test`

## Install
Run from repo root: `bun install`

## Commands
Use these exact commands from the repo root.

```bash
# CLI help
bun run cli --help
bun src/cli.ts --help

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
bun test crypto
bun test --test-name-pattern "base64"
```

Important:
- There is no `start` script.
- `bun run check` runs `biome check --write .` and may rewrite files.
- `bun test` discovers tests under `tests/**/*.test.ts`.

## Verification Expectations
Default verification sequence for code changes:
1. `bun run check`
2. `bun run typecheck`
3. `bun test`

If the change is narrow, run the closest test first:
- `bun test tests/em2/auth/crypto.test.ts`
- `bun test tests/app/server.test.ts`
- `bun test --test-name-pattern "env validation"`

## Repository Layout
```text
src/
  cli.ts               # Bun entrypoint
  cli/                 # Commander command tree
  app/                 # Session-aware application operations
  mcp/                 # stdio/http transport wiring
  domains/em2/
    auth/              # login, captcha, crypto, session persistence
    week-report/       # week-report logic and contracts
    shared/            # shared EM2 request helpers
  shared/
    config/            # app constants + env bootstrap
    mcp/               # MCP result helpers
    types/             # shared TS helpers and EM2 types
  tools/               # MCP tool registration
tests/                 # bun:test suites mirroring source areas
```

## Architecture Rules
- Keep `src/cli.ts` as a thin bootstrap entrypoint.
- Keep command tree logic in `src/cli/`.
- Keep `src/app/operations.ts` as the bridge between CLI/MCP layers and domain services.
- Keep `src/app/server.ts` thin; it should assemble MCP tools, not hold business logic.
- Keep EM2 auth/session code in `src/domains/em2/auth/`.
- Keep week-report payload shaping and parsing in `src/domains/em2/week-report/`.
- Keep MCP tool registration in `src/tools/`; tools should delegate to app operations.

## Formatting and Imports
Biome is authoritative.
- Use spaces for indentation and LF line endings.
- Use single quotes in TS files.
- Omit semicolons where Biome does.
- Let Biome organize imports.
- Put external imports first, then internal alias imports.
- Prefer `@/...` aliases over long relative paths.
- Use `import type` for type-only imports.
- Avoid wildcard imports.
Common aliases:
- `@/app/...`
- `@/cli/...`
- `@/domains/...`
- `@/shared/...`
- `@/tools/...`

## Naming Conventions
- Files: kebab-case
- Functions and variables: camelCase
- Types and interfaces: PascalCase
- True constants: UPPER_SNAKE_CASE

## TypeScript Rules
`tsconfig.json` is strict. Respect these settings and patterns:
- `strict: true`
- `noUncheckedIndexedAccess: true`
- `noImplicitOverride: true`
- `verbatimModuleSyntax: true`
- `moduleResolution: bundler`
- Do not introduce `any`.
- Prefer `unknown` at boundaries, then narrow explicitly.
- Reuse guards from `src/shared/types/object.ts` when parsing unknown payloads.
- Keep shared EM2 types in `src/shared/types/em2.ts`; keep domain-local types local unless reused.
- Use typed `ofetch` generics when the response shape is known.

## Error Handling
Follow existing repo patterns instead of inventing new ones.
- Normalize surfaced errors with `error instanceof Error ? error.message : String(error)`.
- Throw `Error` with clear user-facing messages.
- Keep result handling aligned with shapes like `status` and `errorMessage`.
- Do not silently swallow important failures.
- Use empty `catch {}` only for intentionally ignorable cases; this should be rare.

In practice, CLI and MCP layers convert failures to printable messages, app operations throw actionable errors like `创建失败: ...`, and domain code validates unknown responses before using them.

## Environment and Config
- Define env parsing in `src/shared/config/env.ts`.
- Access runtime env through `env` from `src/shared/config/runtime.ts`.
- Avoid direct `process.env` access outside config bootstrap.
- Reuse constants from `src/shared/config/app.ts`.
- Be careful in tests: importing runtime `env` triggers validation.

## HTTP, Session, and MCP Rules
- Use the repo's EM2 request helpers.
- Use `createEM2Fetch(session)` from `src/domains/em2/auth/http.ts` rather than raw `fetch`.
- Preserve cookie handling through existing request interceptors.
- Use `.raw()` only when headers or status are required.
- Be careful when editing `src/domains/em2/auth/client.ts` or `src/domains/em2/auth/http.ts`; they affect login/session persistence.
- Validate MCP tool inputs with `zod`.
- Delegate authenticated MCP work through app operations.
- Return MCP responses through helpers in `src/shared/mcp/result.ts`.
- Keep transport-specific code in `src/mcp/stdio.ts` and `src/mcp/http.ts`.

## Testing Conventions
- Use `bun:test`.
- Keep tests under `tests/**/*.test.ts`.
- Mirror source structure where practical.
- Keep tests deterministic; avoid live network dependencies.
- Use `mock.module(...)` when isolating domain or service dependencies.
- Prefer helper functions and table-driven cases for parsing and date logic.

## Local Instruction Files
Checked in this repo:
- `.cursor/rules/`: not present
- `.cursorrules`: not present
- `.github/copilot-instructions.md`: not present
If any of those files are added later, treat them as higher-priority supplements to this document.

## Common Pitfalls
- Do not invent a `bun run start` workflow.
- Do not bypass app/domain layers with ad hoc request code.
- Do not replace validated env access with direct `process.env` reads.
- Do not assume `bun run check` is read-only.
- Do not leave MCP or business logic inside transport/bootstrap files.
