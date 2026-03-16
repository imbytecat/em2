# AGENTS.md

## Project Overview
auto-em2 is a Bun-based MCP server for EM2 automation.
It handles encrypted login, captcha solving, session persistence, and EM2 week report APIs.

## Toolchain
- Runtime manager: `mise` (`mise.toml` uses `bun = "latest"`)
- Runtime/language: Bun + TypeScript (`type: "module"`)
- Lint/format: Biome (`biome.json`)
- Typecheck: `tsc --noEmit`

## Commands
Run from repo root:

```bash
# Install deps
bun install

# Dev watch mode
bun run dev

# Run server once (no watch)
bun src/cli.ts

# Build standalone binary
bun run build

# Lint + format (writes fixes)
bun run check

# Type check
bun run typecheck

# All tests
bun test

# Single test file by name fragment
bun test crypto

# Single test file by exact path
bun test tests/em2/week-report/service.test.ts

# Specific test case(s)
bun test --test-name-pattern "base64"
```

Important:
- There is no `start` script in `package.json`.
- `bun run check` runs `biome check --write .` and may modify files.

## Repository Layout
```text
src/
  cli.ts
  app/
    result.ts
    server.ts
    session.ts
  domains/
    em2/
      auth/
        captcha.ts
        client.ts
        crypto.ts
        http.ts
        session-store.ts
      week-report/
        domain.ts
        service.ts
  shared/
    config/
      app.ts
      env.ts
      runtime.ts
    mcp/
      result.ts
    types/
      em2.ts
  tools/
    em2/
      login.ts
      week-report.ts
tests/
  em2/
    auth/
      crypto.test.ts
    week-report/
      service.test.ts
  shared/
    config/
      env.test.ts
```

## Code Style

### Formatting
- Follow `biome.json`.
- Use spaces, LF line endings.
- Prefer single quotes in TS.
- Semicolons are generally omitted (`asNeeded`).
- Run `bun run check` after edits.

### Imports
- External imports first, then internal.
- Prefer `import type { ... }` for type-only imports.
- Prefer alias imports where available (`@/app/...`, `@/domains/...`, `@/shared/...`, `@/tools/...`).
- Avoid wildcard imports.

### Naming
- Files: kebab-case (`week-report.ts`, `em2-client.ts`).
- Variables/functions: camelCase (`ensureLoggedIn`, `currentSession`).
- Types/interfaces: PascalCase (`EM2Session`, `WeekReportListResponse`).
- Constants: UPPER_SNAKE_CASE (`MAX_LOGIN_RETRIES`, `CJY_API_URL`).

### TypeScript Rules
- Respect `tsconfig.json` strict settings:
  - `strict: true`
  - `noUncheckedIndexedAccess: true`
  - `noImplicitOverride: true`
  - `verbatimModuleSyntax: true`
- Do not introduce `any`; use `unknown` and narrow.
- Keep shared EM2 interfaces in `src/shared/types/em2.ts`; prefer domain-local types when a type is not cross-domain.
- Use typed `ofetch` generics when response shape is known.

### Error Handling
- Keep existing result-object patterns (`success/message`) in business logic.
- `catch {}` is allowed only for intentionally ignorable failures (for example cached session load).
- For surfaced errors, normalize messages with:
  - `error instanceof Error ? error.message : String(error)`
- Do not silently swallow business-critical errors.

### Environment and Config
- Read runtime vars through `env` from `src/shared/config/runtime.ts`.
- Add new env vars in the `createEnv` schema in `src/shared/config/env.ts`.
- Avoid direct `process.env` use outside config bootstrap.
- Reuse exported constants from `src/shared/config/app.ts` (`APP_NAME`, `USER_AGENT`, `paths`).

### HTTP and Session
- For EM2 APIs, use `createEM2Fetch(session)` from `src/domains/em2/auth/http.ts`.
- Do not replace EM2 calls with raw `fetch`.
- Cookie state is updated via interceptors into `session.cookies`.
- Use `.raw()` when status/headers are required.

### MCP Server Patterns
- `src/cli.ts` uses `StdioServerTransport`; keep this unless transport is intentionally changed.
- `src/app/server.ts` should stay a thin MCP assembly layer.
- New tools should:
  - validate input with `zod`
  - use `withSession(...)` for auth-protected calls
  - return `textResult(...)` / `errorResult(...)`

## Testing Guidance
- Framework: `bun:test`.
- Test files: `tests/**/*.test.ts`.
- Keep tests deterministic (no live network dependencies).
- For env tests, build isolated `createEnv(...)` inputs.
- Prefer table-driven tests for date/logic helpers.

## Verification Expectations for Agents
For code changes, run at minimum:
1. `bun run check`
2. `bun run typecheck`
3. `bun test`

If scope is narrow, run focused tests first:
- `bun test tests/em2/auth/crypto.test.ts`
- `bun test --test-name-pattern "env validation"`

## Cursor/Copilot Rules
Checked for repo-local instruction files:
- `.cursor/rules/`: not present
- `.cursorrules`: not present
- `.github/copilot-instructions.md`: not present

If these files are added later, treat them as higher-priority supplements to this document.

## Common Pitfalls
- Do not reintroduce `bun run start`; it does not exist.
- Do not claim build/lint are missing; `build` and `check` exist.
- Importing runtime `env` triggers validation; avoid in tests unless intentional.
- Changes in `src/domains/em2/auth/client.ts` or `src/domains/em2/auth/http.ts` can break session persistence; test carefully.
