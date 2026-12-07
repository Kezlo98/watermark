import { lagLevel, type LagLevel } from "@/lib/lag";
import { cn } from "@/lib/utils";

const LEVEL_FILL: Record<LagLevel, string> = {
  ok: "bg-muted-foreground/40",
  warn: "bg-status-rebalancing/60",
  critical: "bg-semantic-red/60",
};

interface LagShareBarProps {
  lag: number;
  maxLag: number;
  muted?: boolean;
}

export function LagShareBar({ lag, maxLag, muted }: LagShareBarProps) {
  const share = maxLag > 0 ? Math.min(lag / maxLag, 1) : 0;
  return (
    <div className="mt-1 h-0.5 w-full rounded-full bg-gauge-track" aria-hidden>
      <div
        className={cn("h-full rounded-full", muted ? LEVEL_FILL.ok : LEVEL_FILL[lagLevel(lag)])}
        style={{ width: `${share * 100}%` }}
      />
    </div>
  );
}
