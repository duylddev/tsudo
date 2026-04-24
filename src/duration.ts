export const DEFAULT_DURATION_MS = 10 * 60 * 1000;
export const MAX_DURATION_MS = 24 * 60 * 60 * 1000;

const durationPattern = /^(\d+)([mhd])$/;

export function parseDuration(input: string | undefined): number {
  if (!input) {
    return DEFAULT_DURATION_MS;
  }

  const match = durationPattern.exec(input.trim());
  if (!match) {
    throw new Error("Duration must use a format like 10m, 30m, 1h, or 1d.");
  }

  const amount = Number(match[1]);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error("Duration amount must be a positive integer.");
  }

  const unit = match[2];
  const multiplier = unit === "m" ? 60 * 1000 : unit === "h" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const durationMs = amount * multiplier;

  if (durationMs > MAX_DURATION_MS) {
    throw new Error("Duration cannot exceed 24 hours.");
  }

  return durationMs;
}

export function formatDuration(durationMs: number): string {
  const minutes = Math.round(durationMs / (60 * 1000));
  if (minutes < 60) {
    return `${minutes}m`;
  }

  const hours = durationMs / (60 * 60 * 1000);
  if (Number.isInteger(hours)) {
    return `${hours}h`;
  }

  return `${minutes}m`;
}
