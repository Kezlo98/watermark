export type LagLevel = "ok" | "warn" | "critical";

export const LAG_WARN_THRESHOLD = 1_000;
export const LAG_CRITICAL_THRESHOLD = 10_000;

export function lagLevel(lag: number): LagLevel {
  if (lag > LAG_CRITICAL_THRESHOLD) return "critical";
  if (lag >= LAG_WARN_THRESHOLD) return "warn";
  return "ok";
}
