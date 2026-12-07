import { cn } from "@/lib/utils";

type StatusVariant = "healthy" | "rebalancing" | "dead" | "empty";

interface StatusBadgeProps {
  status: StatusVariant;
  label: string;
  className?: string;
  pulse?: boolean;
}

const VARIANT_STYLES: Record<StatusVariant, { text: string; dot: string }> = {
  healthy: { text: "text-status-healthy-foreground dark:text-status-healthy", dot: "bg-status-healthy" },
  rebalancing: { text: "text-status-rebalancing-foreground dark:text-status-rebalancing", dot: "bg-status-rebalancing" },
  dead: { text: "text-status-dead-foreground dark:text-status-dead", dot: "bg-status-dead" },
  empty: { text: "text-status-empty-foreground dark:text-status-empty", dot: "bg-status-empty" },
};

/** Only a rebalancing group is in motion, so only it pulses by default. */
export function StatusBadge({ status, label, className, pulse = status === "rebalancing" }: StatusBadgeProps) {
  const styles = VARIANT_STYLES[status];

  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", styles.text, className)}>
      <span
        className={cn(
          "size-1.5 rounded-full",
          styles.dot,
          pulse && "animate-pulse"
        )}
      />
      {label}
    </span>
  );
}
