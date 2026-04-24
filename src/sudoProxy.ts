import { spawn } from "node:child_process";
import { classifyCommand } from "./danger.js";
import { appendCommandLog } from "./logs.js";
import type { SessionRecord } from "./session.js";

export interface RunResult {
  exitCode: number | null;
  signal: NodeJS.Signals | null;
}

export async function validateSudoPassword(password: string): Promise<void> {
  const result = await runSudoProcess(password, ["-v"], { stdio: ["pipe", "ignore", "pipe"] });
  if (result.exitCode !== 0) {
    throw new Error("sudo password validation failed.");
  }
}

export async function runPrivilegedCommand(session: SessionRecord, argv: string[], cwd = process.cwd()): Promise<RunResult> {
  if (argv.length === 0) {
    throw new Error("No command was provided after --.");
  }

  const danger = classifyCommand(argv);
  console.log(`tsudo command: sudo -- ${argv.map(quoteShellArg).join(" ")}`);
  if (danger.level !== "safe") {
    console.error(`tsudo warning: ${danger.level}: ${danger.reason}`);
  }

  const result = await runSudoProcess(session.password, ["--", ...argv], { cwd, stdio: ["pipe", "inherit", "inherit"] });
  await appendCommandLog({
    timestamp: new Date().toISOString(),
    sessionId: session.id,
    cwd,
    argv,
    exitCode: result.exitCode,
    signal: result.signal,
    danger,
  });

  return result;
}

function runSudoProcess(
  password: string,
  sudoArgs: string[],
  options: { cwd?: string; stdio: ["pipe", "ignore" | "inherit", "pipe" | "inherit"] },
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn("sudo", ["-S", "-p", "", ...sudoArgs], options);
    let stderr = "";

    if (child.stderr && options.stdio[2] === "pipe") {
      child.stderr.setEncoding("utf8");
      child.stderr.on("data", (chunk: string) => {
        stderr += chunk;
      });
    }

    child.on("error", reject);
    child.on("close", (exitCode, signal) => {
      if (exitCode !== 0 && stderr.trim()) {
        console.error(stderr.trim());
      }
      resolve({ exitCode, signal });
    });

    if (!child.stdin) {
      reject(new Error("sudo stdin is unavailable."));
      return;
    }

    child.stdin.end(`${password}\n`);
  });
}

export function quoteShellArg(arg: string): string {
  if (/^[A-Za-z0-9_./:=@+-]+$/.test(arg)) {
    return arg;
  }
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}
