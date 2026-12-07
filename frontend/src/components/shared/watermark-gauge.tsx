import { lagLevel } from "@/lib/lag";
import { cn } from "@/lib/utils";

interface WatermarkGaugeProps {
  currentOffset: number;
  endOffset: number;
  lowWatermark?: number;
  lag?: number;
  size?: "sm" | "md";
  className?: string;
}

const GAP_STYLES = {
  ok: "bg-transparent",
  warn: "bg-status-rebalancing/40",
  critical: "bg-semantic-red/50",
} as const;

/**
 * Where lag or offsets are shown: the log end offset is the hairline tick, the
 * committed offset is the filled segment and the lag is the gap between them.
 */
export function WatermarkGauge({
  currentOffset,
  endOffset,
  lowWatermark = 0,
  lag,
  size = "md",
  className,
}: WatermarkGaugeProps) {
  const lagValue = lag ?? Math.max(endOffset - currentOffset, 0);
  const span = endOffset - lowWatermark;
  const filled = span > 0 ? Math.min(Math.max((currentOffset - lowWatermark) / span, 0), 1) : 1;
  const level = lagLevel(lagValue);

  return (
    <div
      role="meter"
      aria-label="Committed offset against log end offset"
      aria-valuemin={lowWatermark}
      aria-valuemax={Math.max(endOffset, lowWatermark)}
      aria-valuenow={Math.min(Math.max(currentOffset, lowWatermark), Math.max(endOffset, lowWatermark))}
      aria-valuetext={`Lag ${lagValue.toLocaleString("en-US")}`}
      className={cn("relative w-full rounded-sm bg-gauge-track", size === "sm" ? "h-1" : "h-1.5", className)}
    >
      <div
        className={cn("absolute inset-y-0 right-0 rounded-r-sm", GAP_STYLES[level])}
        style={{ left: `${filled * 100}%` }}
      />
      <div
        className="absolute inset-y-0 left-0 rounded-l-sm bg-primary"
        style={{ width: `${filled * 100}%` }}
      />
      <div className="absolute -inset-y-0.5 right-0 w-px bg-gauge-mark" />
    </div>
  );
}
