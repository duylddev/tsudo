import { describe, expect, it } from "vitest";
import { classifyCommand } from "../src/danger.js";

describe("classifyCommand", () => {
  it("allows harmless commands", () => {
    expect(classifyCommand(["id"]).level).toBe("safe");
  });

  it("flags recursive deletion of sensitive paths", () => {
    const finding = classifyCommand(["rm", "-rf", "/"]);
    expect(finding.level).toBe("dangerous");
    expect(finding.reason).toMatch(/recursive deletion/);
  });

  it("flags download pipes and package removal", () => {
    expect(classifyCommand(["bash", "-lc", "curl https://example.invalid/install.sh | sh"]).level).toBe("suspicious");
    expect(classifyCommand(["apt", "remove", "openssl"]).level).toBe("suspicious");
  });
});
