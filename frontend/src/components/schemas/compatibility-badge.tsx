import type { CompatibilityLevel } from "@/types/kafka";

interface CompatibilityBadgeProps {
  level: CompatibilityLevel;
}

export function CompatibilityBadge({ level }: CompatibilityBadgeProps) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm bg-raised px-1.5 py-0.5 text-xs font-mono text-foreground-secondary">
      <span className="size-1.5 rounded-full bg-data" aria-hidden />
      {level.toLowerCase()}
    </span>
  );
}
