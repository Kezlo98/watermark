import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { StartPosition, MessageFormat } from "@/types/kafka";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const FETCH_LIMIT_OPTIONS = [50, 100, 200, 500] as const;

interface MessagesFilterBarProps {
  startPosition: StartPosition;
  onStartPositionChange: (pos: StartPosition) => void;
  customOffset: number;
  onCustomOffsetChange: (offset: number) => void;
  fromDate: string;
  onFromDateChange: (date: string) => void;
  format: MessageFormat;
  onFormatChange: (fmt: MessageFormat) => void;
  fetchLimit: number;
  onFetchLimitChange: (limit: number) => void;
  bodyFilter: string;
  onBodyFilterChange: (filter: string) => void;
  onRefresh: () => void;
  isFetching: boolean;
  autoRefresh: boolean;
  onAutoRefreshToggle: () => void;
  countdown: number;
  onStartLiveTail: () => void;
  messageCount: number;
  selectMode: boolean;
  onSelectModeToggle: () => void;
  selectedCount: number;
  sortDir: "asc" | "desc";
  onSortDirToggle: () => void;
}

export function MessagesFilterBar({
  startPosition,
  onStartPositionChange,
  customOffset,
  onCustomOffsetChange,
  fromDate,
  onFromDateChange,
  format,
  onFormatChange,
  fetchLimit,
  onFetchLimitChange,
  bodyFilter,
  onBodyFilterChange,
  onRefresh,
  isFetching,
  autoRefresh,
  onAutoRefreshToggle,
  countdown,
  onStartLiveTail,
  messageCount,
  selectMode,
  onSelectModeToggle,
  selectedCount,
  sortDir,
  onSortDirToggle,
}: MessagesFilterBarProps) {
  // Secondary controls stay one click away so the primary row matches the design.
  const [moreOpen, setMoreOpen] = useState(false);
  const field = "h-9 px-2.5 bg-secondary border border-border rounded-lg text-sm text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-ring/40";
  const toggleBtn = (on: boolean) => cn("h-9 gap-1.5 px-3 text-sm", on ? "text-foreground bg-accent" : "text-muted-foreground");

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">From</span>
          <Select value={startPosition} onValueChange={(v) => onStartPositionChange(v as StartPosition)}>
            <SelectTrigger className="h-9 w-auto min-w-28 px-3 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Latest">Latest</SelectItem>
              <SelectItem value="Earliest">Earliest</SelectItem>
              <SelectItem value="CustomOffset">Custom offset</SelectItem>
              <SelectItem value="FromDate">From date</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {startPosition === "CustomOffset" && (
          <input
            type="number"
            min={0}
            value={customOffset}
            onChange={(e) => onCustomOffsetChange(Math.max(0, Number(e.target.value)))}
            placeholder="Offset"
            aria-label="Start offset"
            className={cn(field, "w-28")}
          />
        )}

        {startPosition === "FromDate" && (
          <input
            type="datetime-local"
            value={fromDate}
            onChange={(e) => onFromDateChange(e.target.value)}
            aria-label="Start date"
            className={field}
          />
        )}

        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Show</span>
          <Select value={String(fetchLimit)} onValueChange={(v) => onFetchLimitChange(Number(v))}>
            <SelectTrigger className="h-9 w-auto min-w-36 px-3 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FETCH_LIMIT_OPTIONS.map((n) => (
                <SelectItem key={n} value={String(n)}>{n} messages</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <SearchInput
          value={bodyFilter}
          onChange={onBodyFilterChange}
          placeholder="Key or value contains"
          className="min-w-48 max-w-xl flex-1"
        />

        <Button
          variant="secondary"
          onClick={onRefresh}
          disabled={isFetching}
          className={cn("h-9 px-4 text-sm font-semibold", isFetching && "cursor-wait opacity-60")}
        >
          {isFetching ? "Fetching" : "Fetch"}
        </Button>

        <Button
          variant="ghost"
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={moreOpen}
          className="ml-auto h-9 gap-1.5 px-3 text-sm text-foreground-secondary"
        >
          More options
          <Icon name={moreOpen ? "chevron-up" : "chevron-down"} className="size-3.5" />
        </Button>
      </div>

      {moreOpen && (
        <div className="flex items-center gap-2 flex-wrap rounded-lg border border-border bg-card px-3 py-2">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Format</span>
            <Select value={format} onValueChange={(v) => onFormatChange(v as MessageFormat)}>
              <SelectTrigger className="h-8 w-auto px-2.5 text-xs font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["Auto", "String", "JSON", "Avro", "Protobuf", "Hex"] as MessageFormat[]).map((f) => (
                  <SelectItem key={f} value={f}>{f}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={onSortDirToggle}
                aria-label="Sort by time (ascending or descending)"
                className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground"
              >
                <Icon name={sortDir === "asc" ? "arrow-up" : "arrow-down"} className="size-3.5" />
                {sortDir === "asc" ? "ASC" : "DESC"}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">Sort by time (ASC/DESC)</TooltipContent>
          </Tooltip>

          <Button
            variant="outline"
            size="sm"
            onClick={onAutoRefreshToggle}
            aria-pressed={autoRefresh}
            className={cn(toggleBtn(autoRefresh), "h-8 px-2.5 text-xs")}
          >
            <Icon name={autoRefresh ? "timer-off" : "timer"} className="size-3.5" />
            {autoRefresh ? (
              <>
                Stop
                <span className="tabular-nums font-mono text-xs opacity-80">({countdown}s)</span>
              </>
            ) : (
              "Auto refresh (10s)"
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={onSelectModeToggle}
            aria-pressed={selectMode}
            className={cn(toggleBtn(selectMode), "h-8 px-2.5 text-xs")}
          >
            <Icon name="check-square" className="size-3.5" tone={selectMode ? "default" : "muted"} />
            Select{selectedCount > 0 && ` (${selectedCount})`}
          </Button>

          <Button variant="outline" size="sm" onClick={onStartLiveTail} className="h-8 gap-1.5 px-3 text-xs">
            <Icon name="radio" className="size-3.5" />
            Live tail
          </Button>

          <span className="ml-auto whitespace-nowrap pl-1 font-mono text-xs tabular-nums text-muted-foreground">
            {messageCount} {messageCount === 1 ? "message" : "messages"}
          </span>
        </div>
      )}
    </div>
  );
}
