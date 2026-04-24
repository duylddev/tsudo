#!/usr/bin/env node
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { parseDuration, formatDuration } from "./duration.js";
import { classifyCommand } from "./danger.js";
import { readCommandLogs } from "./logs.js";
import { clearSession, createSession, loadSession, validateToken } from "./session.js";
import { runPrivilegedCommand, validateSudoPassword } from "./sudoProxy.js";

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;

  try {
    if (!command || /^\d+[mhd]$/.test(command)) {
      return await createToken(command);
    }

    if (command === "run") {
      return await runCommand(rest);
    }

    if (command === "logs") {
      return await showLogs(rest);
    }

    if (command === "check") {
      return await checkLogs();
    }

    if (command === "status") {
      return await showStatus();
    }

    if (command === "clear") {
      await clearSession();
      console.log("tsudo session cleared.");
      return 0;
    }

    printHelp();
    return 1;
  } catch (error) {
    console.error(`tsudo: ${(error as Error).message}`);
    return 1;
  }
}

async function createToken(durationInput: string | undefined): Promise<number> {
  const durationMs = parseDuration(durationInput);
  const password = await promptHidden("sudo password: ");
  await validateSudoPassword(password);
  const { token, record } = await createSession(password, durationMs);

  console.log("Temporary tsudo token:");
  console.log(token);
  console.log(`Expires at: ${record.expiresAt} (${formatDuration(durationMs)})`);
  console.log("Give this temporary token to the AI agent, not your real sudo password.");
  return 0;
}

async function runCommand(args: string[]): Promise<number> {
  const separatorIndex = args.indexOf("--");
  const tokenIndex = args.indexOf("--token");
  const token = tokenIndex >= 0 ? args[tokenIndex + 1] : undefined;

  if (!token) {
    throw new Error("run requires --token <token>.");
  }

  if (separatorIndex < 0) {
    throw new Error("run requires -- before the command.");
  }

  const commandArgv = args.slice(separatorIndex + 1);
  const session = await validateToken(token);
  const result = await runPrivilegedCommand(session, commandArgv);
  return result.exitCode ?? 1;
}

async function showLogs(args: string[]): Promise<number> {
  const count = args[0] ? Number(args[0]) : 10;
  if (!Number.isSafeInteger(count) || count <= 0) {
    throw new Error("logs count must be a positive integer.");
  }

  const logs = await readCommandLogs(count);
  if (logs.length === 0) {
    console.log("No tsudo logs found.");
    return 0;
  }

  for (const entry of logs) {
    const command = entry.argv.join(" ");
    console.log(`${entry.timestamp} exit=${entry.exitCode ?? entry.signal ?? "unknown"} danger=${entry.danger.level} cwd=${entry.cwd} :: ${command}`);
  }
  return 0;
}

async function checkLogs(): Promise<number> {
  const logs = await readCommandLogs(Number.MAX_SAFE_INTEGER);
  const findings = logs.filter((entry) => entry.danger.level !== "safe" || classifyCommand(entry.argv).level !== "safe");

  if (findings.length === 0) {
    console.log("No suspicious tsudo commands found in logs.");
    return 0;
  }

  for (const entry of findings) {
    const danger = entry.danger.level !== "safe" ? entry.danger : classifyCommand(entry.argv);
    console.log(`${entry.timestamp} ${danger.level}: ${danger.reason} :: ${entry.argv.join(" ")}`);
  }

  return 2;
}

async function showStatus(): Promise<number> {
  const session = await loadSession();
  if (!session) {
    console.log("No active tsudo session.");
    return 1;
  }

  const expiresAt = new Date(session.expiresAt);
  if (expiresAt.getTime() <= Date.now()) {
    await clearSession();
    console.log("The tsudo session has expired.");
    return 1;
  }

  console.log(`Active tsudo session expires at ${session.expiresAt}.`);
  return 0;
}

async function promptHidden(prompt: string): Promise<string> {
  const rl = createInterface({ input, output });
  const mutableOutput = output as NodeJS.WriteStream & { muted?: boolean };
  const originalWrite = mutableOutput.write.bind(mutableOutput);

  mutableOutput.muted = false;
  mutableOutput.write = ((chunk: Uint8Array | string, encoding?: BufferEncoding, callback?: (error?: Error | null) => void) => {
    if (mutableOutput.muted) {
      if (typeof callback === "function") {
        callback();
      }
      return true;
    }
    return originalWrite(chunk, encoding, callback);
  }) as typeof output.write;

  try {
    originalWrite(prompt);
    mutableOutput.muted = true;
    const answer = await rl.question("");
    mutableOutput.muted = false;
    originalWrite("\n");
    return answer;
  } finally {
    mutableOutput.write = originalWrite as typeof output.write;
    rl.close();
  }
}

function printHelp(): void {
  console.log(`Usage:
  tsudo [duration]                 Create a temporary token, default 10m
  tsudo run --token <token> -- cmd  Run a command through sudo
  tsudo logs [count]               Show recent command logs
  tsudo check                      Report suspicious commands in logs
  tsudo status                     Show active session status
  tsudo clear                      Clear the active session

Durations: 10m, 30m, 1h, 1d. Maximum: 1d.`);
}

main(process.argv.slice(2)).then((exitCode) => {
  process.exitCode = exitCode;
});
