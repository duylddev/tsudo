import { mkdir } from "node:fs/promises";
import { getBaseDir } from "./paths.js";

export async function ensureBaseDir(): Promise<void> {
  await mkdir(getBaseDir(), { recursive: true, mode: 0o700 });
}
