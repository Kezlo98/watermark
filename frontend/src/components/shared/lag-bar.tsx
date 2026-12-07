import type { LagLevel } from "@/lib/lag";
import { cn } from "@/lib/utils";

const LEVEL_FILL: Record<LagLevel, string> = {
  ok: "bg-lag/60",
  warn: "bg-lag",
  critical: "bg-lag",
};

interface LagBarProps {
  value: number;
  max: number;
  level?: LagLevel;
  /** Stale groups render grey so they do not compete with active lag. */
  stale?: boolean;
  /** "lag" orange for lagging rows, "data" blue for small lag that is still healthy. */
  tone?: "lag" | "data";
  className?: string;
}

/** 4px lag track used in list rows; the fill is the group's share of the largest lag. */
export function LagBar({ value, max, level = "warn", stale, tone = "lag", className }: LagBarProps) {
  const raw = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  // A visible sliver keeps small nonzero lag from reading as zero.
  const share = raw > 0 ? Math.max(raw, 0.02) : 0;
  const fill = stale ? "bg-muted-foreground/40" : tone === "data" ? "bg-data" : LEVEL_FILL[level];
  return (
    <div className={cn("h-1 w-full rounded-full bg-gauge-track", className)} aria-hidden>
      <div
        className={cn("h-full rounded-full", fill)}
        style={{ width: `${share * 100}%` }}
      />
    </div>
  );
}
