import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSession, loadSession, validateToken } from "../src/session.js";

let tsudoHome: string;

beforeEach(async () => {
  tsudoHome = await mkdtemp(join(tmpdir(), "tsudo-test-"));
  process.env.TSUDO_HOME = tsudoHome;
});

afterEach(async () => {
  delete process.env.TSUDO_HOME;
  await rm(tsudoHome, { recursive: true, force: true });
});

describe("session", () => {
  it("stores only the token hash", async () => {
    const { token, record } = await createSession("real-password", 60_000, new Date("2026-01-01T00:00:00.000Z"));
    const stored = await loadSession();

    expect(stored?.tokenHash).toBe(record.tokenHash);
    expect(stored?.tokenHash).not.toContain(token);
    expect(stored?.expiresAt).toBe("2026-01-01T00:01:00.000Z");
  });

  it("validates correct tokens and rejects expired tokens", async () => {
    const { token } = await createSession("real-password", 60_000, new Date("2026-01-01T00:00:00.000Z"));
    await expect(validateToken(token, new Date("2026-01-01T00:00:30.000Z"))).resolves.toMatchObject({ password: "real-password" });
    await expect(validateToken(token, new Date("2026-01-01T00:02:00.000Z"))).rejects.toThrow(/expired/);
  });

  it("rejects invalid tokens", async () => {
    await createSession("real-password", 60_000);
    await expect(validateToken("wrong-token")).rejects.toThrow(/Invalid/);
  });
});
