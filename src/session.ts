import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import { ensureBaseDir } from "./fs.js";
import { getSessionPath } from "./paths.js";

export interface SessionRecord {
  id: string;
  tokenHash: string;
  salt: string;
  password: string;
  createdAt: string;
  expiresAt: string;
}

export interface CreatedSession {
  token: string;
  record: SessionRecord;
}

export async function createSession(password: string, durationMs: number, now = new Date()): Promise<CreatedSession> {
  await ensureBaseDir();

  const token = randomBytes(32).toString("base64url");
  const salt = randomBytes(16).toString("base64url");
  const record: SessionRecord = {
    id: randomBytes(8).toString("hex"),
    tokenHash: hashToken(token, salt),
    salt,
    password,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + durationMs).toISOString(),
  };

  await writeFile(getSessionPath(), `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
  return { token, record };
}

export async function loadSession(): Promise<SessionRecord | null> {
  try {
    return JSON.parse(await readFile(getSessionPath(), "utf8")) as SessionRecord;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

export async function clearSession(): Promise<void> {
  try {
    await rm(getSessionPath());
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }
}

export async function validateToken(token: string, now = new Date()): Promise<SessionRecord> {
  const session = await loadSession();
  if (!session) {
    throw new Error("No tsudo session exists. Ask the user to run tsudo first.");
  }

  if (new Date(session.expiresAt).getTime() <= now.getTime()) {
    await clearSession();
    throw new Error("The tsudo temporary token has expired. Ask the user to run tsudo again.");
  }

  const expected = Buffer.from(session.tokenHash, "hex");
  const actual = Buffer.from(hashToken(token, session.salt), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new Error("Invalid tsudo temporary token.");
  }

  return session;
}

export function hashToken(token: string, salt: string): string {
  return scryptSync(token, salt, 32).toString("hex");
}
