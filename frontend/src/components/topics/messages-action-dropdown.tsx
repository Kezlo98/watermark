import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface MessagesActionDropdownProps {
  onProduce: () => void;
  onDeleteBeforeDate: () => void;
  onPurgeTopic: () => void;
  disabled?: boolean;
}

export function MessagesActionDropdown({ onProduce, onDeleteBeforeDate, onPurgeTopic, disabled }: MessagesActionDropdownProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button disabled={disabled} className="gap-1.5">
          Actions
          <Icon name="chevron-down" className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onProduce}>
          <Icon name="send" className="size-3.5" tone="muted" />
          Produce message
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onDeleteBeforeDate} className="text-semantic-red focus:text-semantic-red">
          <Icon name="calendar-x" className="size-3.5" tone="danger" />
          Delete before date…
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onPurgeTopic} className="text-semantic-red focus:text-semantic-red">
          <Icon name="trash" className="size-3.5" tone="danger" />
          Purge topic…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
