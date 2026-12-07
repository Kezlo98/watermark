import type { CompatibilityLevel } from "@/types/kafka";

interface CompatibilityBadgeProps {
  level: CompatibilityLevel;
}

export function CompatibilityBadge({ level }: CompatibilityBadgeProps) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {level.toLowerCase()}
    </span>
  );
}
