# AGENTS.md

## Project Overview

auto-em2 is an MCP (Model Context Protocol) server that automates login and API interactions with the EM2 system. It handles RSA-encrypted authentication, captcha solving via Chaojiying (超级鹰), and cookie-based session management. Runs on Bun.

## Commands

```bash
# Runtime managed via mise (see mise.toml)
bun install            # install dependencies
bun run start          # start MCP server (src/server.ts)
bun test               # run all tests
bun test crypto        # run a single test file by name fragment
bun test src/__tests__/crypto.test.ts  # run by exact path
bun test --test-name-pattern "base64"  # filter individual test cases
```

No build step — Bun runs TypeScript directly. No linter or formatter configured.

## Project Structure

```
src/
├── server.ts            # MCP server entry point (shebang: #!/usr/bin/env bun)
├── config/
│   ├── env.ts           # Environment variable validation (@t3-oss/env-core + zod)
│   └── constants.ts     # App-wide constants (UA, XDG paths, retry limits, API URLs)
├── types/
│   └── index.ts         # All shared interfaces (EM2Session, LoginResult, etc.)
├── lib/
│   ├── http.ts          # ofetch instance factory with cookie/UA interceptors
│   ├── session.ts       # Session persistence (XDG paths via env-paths)
│   ├── crypto.ts        # RSA password encryption (node-forge)
│   ├── captcha.ts       # Chaojiying captcha solver
│   └── em2-client.ts    # Core business logic (login, API calls)
└── __tests__/
    ├── crypto.test.ts
    └── env.test.ts
```

## Code Style

### Formatting
- 2-space indentation, no tabs
- Semicolons always
- Double quotes for strings
- Trailing commas in multi-line constructs (objects, arrays, parameters)

### Imports
- External packages first, then relative imports, separated by a blank line
- Use `import type { ... }` for type-only imports (`verbatimModuleSyntax` enforced)
- Relative paths without `.ts` extension: `"./config/env"` not `"./config/env.ts"`
- Order: external packages → config → lib → types

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { env } from "./config/env";
import { APP_NAME } from "./config/constants";
import { autoLogin } from "./lib/em2-client";
import type { EM2Session } from "./types";
```

### Naming
- **Files**: kebab-case (`em2-client.ts`, `captcha.ts`)
- **Functions / variables**: camelCase (`encryptPassword`, `currentSession`)
- **Interfaces**: PascalCase (`EM2Session`, `LoginResult`)
- **Constants**: UPPER_CASE (`MAX_LOGIN_RETRIES`, `CJY_API_URL`)

### Exports
- Named exports only — no default exports anywhere
- Re-export from barrel when appropriate: `export { loadSession } from "./session"`

### TypeScript
- `strict: true` with `noUncheckedIndexedAccess` and `noImplicitOverride`
- No `any` — use `unknown` and narrow with type guards
- Prefer nullish coalescing (`??`) over logical OR (`||`)
- All shared types live in `src/types/index.ts`
- Use inline type annotations for ofetch generics: `api<{ status: string }>(url)`

### Error Handling
- Business logic returns result objects: `{ success: boolean; message: string }`
- Use bare `catch {}` only for truly ignorable failures (session load, cleanup)
- Use `catch (error)` with `error instanceof Error ? error.message : String(error)` when reporting
- Async functions either throw or return discriminated unions — never swallow errors silently in business paths

### Environment Variables
- All env vars validated at startup via `src/config/env.ts` (fail-fast)
- Access through `env.EM2_USERNAME` — never use `process.env` directly in application code
- New env vars: add to `src/config/env.ts` schema AND `.env.example`

### HTTP
- Use `createEM2Fetch(session)` from `src/lib/http.ts` — never raw `fetch` or bare `ofetch`
- Cookie and User-Agent headers are injected automatically via interceptors
- For non-EM2 external calls (e.g., Chaojiying), use `ofetch` directly from the package

### Session Storage
- Paths from `env-paths` (XDG-compliant): `~/Library/Application Support/auto-em2/` on macOS
- Access via `paths.data` from `src/config/constants.ts`

## Testing

- Test files: `src/__tests__/*.test.ts`
- Framework: `bun:test` (built-in, no extra deps)
- Import `{ describe, expect, it }` from `"bun:test"`
- Structure: `describe` block per unit, `it` blocks for cases
- Tests must not depend on real env vars or network — use isolated `createEnv` calls or mocks

```typescript
import { describe, expect, it } from "bun:test";
import { encryptPassword } from "../lib/crypto";

describe("encryptPassword", () => {
  it("returns a non-empty base64 string", () => {
    const result = encryptPassword("test123");
    expect(result).toBeTruthy();
    expect(result.length).toBeGreaterThan(0);
  });
});
```

## Key Dependencies

| Package | Purpose |
|---------|---------|
| `@modelcontextprotocol/sdk` | MCP server framework |
| `ofetch` | HTTP client with interceptors (replaces native fetch) |
| `zod` | Runtime schema validation (env vars, MCP tool params) |
| `@t3-oss/env-core` | Type-safe env var validation built on zod |
| `env-paths` | XDG-compliant OS paths for data/config/cache |
| `node-forge` | RSA encryption for EM2 login password |

## Common Pitfalls

- Importing `env` from `src/config/env.ts` triggers validation — tests that don't need real env vars should create their own `createEnv` with mock `runtimeEnv`
- `ofetch` auto-parses JSON responses — use `.raw()` when you need the raw `Response` object
- Session cookies are mutated in-place on the `EM2Session.cookies` Map by the http interceptor
