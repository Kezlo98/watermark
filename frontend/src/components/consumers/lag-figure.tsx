import { Icon } from "@/components/ui/icon";
import { lagLevel, type LagLevel } from "@/lib/lag";
import { cn, formatNumber } from "@/lib/utils";

const LEVEL_TEXT: Record<LagLevel, string> = {
  ok: "text-foreground",
  warn: "text-status-rebalancing-foreground dark:text-status-rebalancing",
  critical: "text-status-dead-foreground dark:text-status-dead",
};

export function LagFigure({ lag, className }: { lag: number; className?: string }) {
  const level = lagLevel(lag);
  return (
    <span className={cn("tabular-nums", LEVEL_TEXT[level], className)}>
      {formatNumber(lag)}
      {level === "critical" && (
        <Icon name="alert-triangle" className="size-3 inline-block ml-1" tone="danger" />
      )}
    </span>
  );
}
