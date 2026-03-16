import { describe, expect, it } from "bun:test";
import { encryptPassword } from "../lib/crypto";

describe("encryptPassword", () => {
  it("returns a non-empty base64 string", () => {
    const result = encryptPassword("test123");
    expect(result).toBeTruthy();
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("produces different ciphertext for different plaintexts", () => {
    const a = encryptPassword("password1");
    const b = encryptPassword("password2");
    expect(a).not.toBe(b);
  });

  it("output is valid base64", () => {
    const result = encryptPassword("hello");
    expect(() => Buffer.from(result, "base64")).not.toThrow();
    expect(Buffer.from(result, "base64").length).toBeGreaterThan(0);
  });
});
