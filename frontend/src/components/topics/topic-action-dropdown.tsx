import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TopicActionDropdownProps {
  topicName: string;
  onEditTags: () => void;
  /** Omit both destructive handlers in read-only mode. */
  onDeleteBeforeDate?: () => void;
  onPurgeTopic?: () => void;
}

export function TopicActionDropdown({ topicName, onEditTags, onDeleteBeforeDate, onPurgeTopic }: TopicActionDropdownProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon-lg" aria-label={`Actions for ${topicName}`} className="text-muted-foreground">
          <span aria-hidden className="text-base leading-none">⋯</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEditTags}>
          <Icon name="tag" className="size-3.5" tone="muted" />
          Edit tags
        </DropdownMenuItem>
        {(onDeleteBeforeDate || onPurgeTopic) && <DropdownMenuSeparator />}
        {onDeleteBeforeDate && (
          <DropdownMenuItem onSelect={onDeleteBeforeDate} className="text-semantic-red focus:text-semantic-red">
            <Icon name="calendar-x" className="size-3.5" tone="danger" />
            Delete before date…
          </DropdownMenuItem>
        )}
        {onPurgeTopic && (
          <DropdownMenuItem onSelect={onPurgeTopic} className="text-semantic-red focus:text-semantic-red">
            <Icon name="trash" className="size-3.5" tone="danger" />
            Purge topic…
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
