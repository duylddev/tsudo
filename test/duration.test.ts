import { describe, expect, it } from "vitest";
import { DEFAULT_DURATION_MS, parseDuration } from "../src/duration.js";

describe("parseDuration", () => {
  it("defaults to 10 minutes", () => {
    expect(parseDuration(undefined)).toBe(DEFAULT_DURATION_MS);
  });

  it("parses minutes and hours", () => {
    expect(parseDuration("30m")).toBe(30 * 60 * 1000);
    expect(parseDuration("1h")).toBe(60 * 60 * 1000);
  });

  it("rejects invalid or excessive durations", () => {
    expect(() => parseDuration("30")).toThrow(/format/);
    expect(() => parseDuration("0m")).toThrow(/positive/);
    expect(() => parseDuration("25h")).toThrow(/24 hours/);
  });
});
