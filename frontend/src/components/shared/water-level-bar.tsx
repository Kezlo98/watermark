import { cn } from "@/lib/utils";

interface WaterLevelBarProps {
  committed: number;
  highWatermark: number;
  className?: string;
}

/** Committed (blue, consumed) against the high watermark; the remainder (orange) is unread. */
export function WaterLevelBar({ committed, highWatermark, className }: WaterLevelBarProps) {
  const max = Math.max(highWatermark, 0);
  const done = Math.min(Math.max(committed, 0), max);
  const consumedPct = max > 0 ? (done / max) * 100 : 100;
  const unread = max - done;
  return (
    <div
      role="meter"
      aria-label="Committed offset against high watermark"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={done}
      aria-valuetext={`${done.toLocaleString("en-US")} of ${max.toLocaleString("en-US")} consumed, ${unread.toLocaleString("en-US")} unread`}
      className={cn("flex h-2 w-full overflow-hidden rounded-sm bg-gauge-track", className)}
    >
      <div className="h-full bg-data" style={{ width: `${consumedPct}%` }} />
      <div className="h-full flex-1 bg-lag" />
    </div>
  );
}
