import { describe, expect, it } from "bun:test";
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

describe("env validation", () => {
  it("throws when required variables are missing", () => {
    expect(() =>
      createEnv({
        server: {
          EM2_USERNAME: z.string().min(1),
          EM2_PASSWORD: z.string().min(1),
        },
        runtimeEnv: { EM2_USERNAME: "", EM2_PASSWORD: "" },
        emptyStringAsUndefined: true,
      }),
    ).toThrow();
  });

  it("passes when all required variables are provided", () => {
    const env = createEnv({
      server: {
        EM2_USERNAME: z.string().min(1),
        EM2_PASSWORD: z.string().min(1),
      },
      runtimeEnv: { EM2_USERNAME: "user", EM2_PASSWORD: "pass" },
      emptyStringAsUndefined: true,
    });

    expect(env.EM2_USERNAME).toBe("user");
    expect(env.EM2_PASSWORD).toBe("pass");
  });

  it("applies default values correctly", () => {
    const env = createEnv({
      server: {
        EM2_BASE_URL: z.string().url().default("https://example.com"),
      },
      runtimeEnv: {},
      emptyStringAsUndefined: true,
    });

    expect(env.EM2_BASE_URL).toBe("https://example.com");
  });
});
