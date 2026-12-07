import type { IconName } from "@/lib/icon-map";
import type { Tone } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  label: string;
  value: string | number;
  /** Accepted for call-site compatibility; cards are numbers only and do not render it. */
  icon?: IconName;
  tone?: Tone;
  trend?: { value: string; positive: boolean };
  className?: string;
}

export function MetricCard({ label, value, trend, className }: MetricCardProps) {
  return (
    <div className={cn("glass-panel p-5", className)}>
      <span className="block text-sm text-foreground-secondary">{label}</span>
      <div className="mt-2 font-sans text-3xl leading-none font-medium text-foreground tabular-nums">
        {value}
      </div>
      {trend && (
        <div
          className={cn(
            "mt-2 text-sm flex items-center gap-1.5",
            trend.positive ? "text-status-healthy-foreground dark:text-status-healthy" : "text-semantic-red"
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full shrink-0",
              trend.positive ? "bg-status-healthy" : "bg-semantic-red"
            )}
          />
          {trend.value}
        </div>
      )}
    </div>
  );
}
