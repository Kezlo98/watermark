import { lagLevel } from "@/lib/lag";

/** Orange when lagging, blue for a small backlog, muted at zero. */
export function lagToneClass(lag: number): string {
  if (lag <= 0) return "text-muted-foreground";
  return lagLevel(lag) === "ok" ? "text-data" : "text-lag";
}
