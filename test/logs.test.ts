import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { appendCommandLog, readCommandLogs, redactLogEntry } from "../src/logs.js";

let tsudoHome: string;

beforeEach(async () => {
  tsudoHome = await mkdtemp(join(tmpdir(), "tsudo-test-"));
  process.env.TSUDO_HOME = tsudoHome;
});

afterEach(async () => {
  delete process.env.TSUDO_HOME;
  await rm(tsudoHome, { recursive: true, force: true });
});

describe("logs", () => {
  it("appends and reads recent JSONL entries", async () => {
    await appendCommandLog({
      timestamp: "2026-01-01T00:00:00.000Z",
      sessionId: "abc123",
      cwd: "/tmp",
      argv: ["id"],
      exitCode: 0,
      signal: null,
      danger: { level: "safe", reason: "ok" },
    });

    expect(await readCommandLogs(10)).toHaveLength(1);
  });

  it("redacts secret-like arguments", () => {
    const entry = redactLogEntry({
      timestamp: "2026-01-01T00:00:00.000Z",
      sessionId: "abc123",
      cwd: "/tmp",
      argv: ["--token", "plain", "password=secret"],
      exitCode: 0,
      signal: null,
      danger: { level: "safe", reason: "ok" },
    });

    expect(entry.argv).toEqual(["[redacted]", "plain", "[redacted]"]);
  });
});
