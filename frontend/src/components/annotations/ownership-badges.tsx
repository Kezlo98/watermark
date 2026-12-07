import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";

interface OwnershipBadgesProps {
  producers: string[];
  consumers: string[];
  maxVisible?: number;
  onEdit?: () => void;
}

export function OwnershipBadges({
  producers,
  consumers,
  maxVisible = 2,
  onEdit,
}: OwnershipBadgesProps) {
  const hasAny = producers.length > 0 || consumers.length > 0;

  const side = (names: string[]) => {
    const extra = names.length - maxVisible;
    const shown = names.slice(0, maxVisible).join(", ");
    return extra > 0 ? `${shown} +${extra}` : shown;
  };

  return (
    <div
      className={cn(
        "flex items-center gap-1 min-w-0 text-xs font-mono text-foreground-secondary",
        onEdit && "cursor-pointer group"
      )}
      onClick={(e) => {
        if (onEdit) {
          e.stopPropagation();
          onEdit();
        }
      }}
    >
      {producers.length > 0 && (
        <span className="truncate" title={`Producers: ${producers.join(", ")}`}>
          {side(producers)}
        </span>
      )}
      {producers.length > 0 && consumers.length > 0 && (
        <span className="text-muted-foreground">→</span>
      )}
      {consumers.length > 0 && (
        <span className="truncate" title={`Consumers: ${consumers.join(", ")}`}>
          {side(consumers)}
        </span>
      )}

      {onEdit && !hasAny && (
        <span className="text-xs font-sans text-muted-foreground transition-colors group-hover:text-foreground-secondary">
          Add tags
        </span>
      )}
      {onEdit && hasAny && (
        <Icon name="pencil" className="size-3 opacity-0 group-hover:opacity-100 transition-opacity ml-0.5" tone="muted" />
      )}
    </div>
  );
}
