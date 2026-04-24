import { appendFile, readFile } from "node:fs/promises";
import { ensureBaseDir } from "./fs.js";
import { getLogPath } from "./paths.js";
import type { DangerFinding } from "./danger.js";

export interface CommandLogEntry {
  timestamp: string;
  sessionId: string;
  cwd: string;
  argv: string[];
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  danger: DangerFinding;
}

export async function appendCommandLog(entry: CommandLogEntry): Promise<void> {
  await ensureBaseDir();
  await appendFile(getLogPath(), `${JSON.stringify(redactLogEntry(entry))}\n`, { mode: 0o600 });
}

export async function readCommandLogs(count = 10): Promise<CommandLogEntry[]> {
  let content = "";
  try {
    content = await readFile(getLogPath(), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }

  return content
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as CommandLogEntry)
    .slice(-count);
}

export function redactLogEntry(entry: CommandLogEntry): CommandLogEntry {
  return {
    ...entry,
    argv: entry.argv.map(redactArg),
  };
}

function redactArg(arg: string): string {
  if (/token|password|passwd|secret|credential/i.test(arg)) {
    return "[redacted]";
  }
  return arg;
}
