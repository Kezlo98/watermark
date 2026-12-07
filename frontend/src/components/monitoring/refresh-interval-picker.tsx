import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { REFRESH_INTERVALS, useAlertRefreshPrefs } from "@/hooks/use-alert-refresh-prefs";

/** Auto-refresh interval picker; the header owns the timer and pause toggle. */
export function RefreshIntervalPicker() {
  const { intervalMs, setIntervalMs } = useAlertRefreshPrefs();
  const label = REFRESH_INTERVALS.find((i) => i.value === intervalMs)?.label ?? `${Math.round(intervalMs / 1000)}s`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="lg" aria-label={`Refresh interval, ${label}`}>
          <Icon name="timer" className="size-4" aria-hidden />
          <span className="font-mono tabular-nums">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[120px]">
        <DropdownMenuLabel>Refresh interval</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={String(intervalMs)} onValueChange={(v) => setIntervalMs(Number(v))}>
          {REFRESH_INTERVALS.map((opt) => (
            <DropdownMenuRadioItem key={opt.value} value={String(opt.value)}>
              {opt.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
