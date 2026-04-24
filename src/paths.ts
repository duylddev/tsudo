import { homedir } from "node:os";
import { join } from "node:path";

const baseDirEnv = "TSUDO_HOME";

export function getBaseDir(): string {
  return process.env[baseDirEnv] ?? join(homedir(), ".tsudo");
}

export function getSessionPath(): string {
  return join(getBaseDir(), "session.json");
}

export function getLogPath(): string {
  return join(getBaseDir(), "logs.jsonl");
}
