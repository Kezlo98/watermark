import { useEffect } from "react";
import { useSettingsStore } from "@/store/settings";
import { useSearchPaletteStore } from "@/store/search-palette";
import { ClusterDropdown } from "./cluster-dropdown";
import { HeaderLiveStatus } from "./header-live-status";
import { SearchCommandPalette } from "@/components/shared/search-command-palette";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";

export function AppHeader() {
  const { openSettings, resolvedTheme, setTheme } = useSettingsStore();
  const { toggle: toggleSearch } = useSearchPaletteStore();

  const isDark = resolvedTheme === "dark";
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPod|iPad/i.test(navigator.userAgent || navigator.platform || "");

  /* Cmd+K / Ctrl+K hotkey for search */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        toggleSearch();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [toggleSearch]);

  return (
    <>
      <header className="sticky top-0 z-40 flex flex-wrap items-center gap-2 border-b border-border bg-background px-4 py-2.5 min-[860px]:gap-3 min-[860px]:px-8 min-[860px]:py-3.5">
        <ClusterDropdown />

        <button
          type="button"
          onClick={toggleSearch}
          aria-label="Search topics, groups and brokers"
          className="order-last flex h-10 min-w-[180px] basis-full items-center gap-2.5 rounded-lg border border-input bg-card px-3 text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-data min-[860px]:order-none min-[860px]:max-w-[340px] min-[860px]:flex-[0_1_340px] min-[860px]:basis-auto"
        >
          <Icon name="search" tone="muted" className="size-[15px] shrink-0" aria-hidden />
          <span className="flex-1 truncate text-left">Jump to a topic, group or broker</span>
          <kbd className="rounded border border-input px-1.5 py-0.5 font-mono text-[11px]">
            {isMac ? "⌘K" : "Ctrl+K"}
          </kbd>
        </button>

        <div className="flex-1" />

        <HeaderLiveStatus />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => setTheme(isDark ? "light" : "dark")}
            >
              <Icon name={isDark ? "sun" : "moon"} className="size-4" aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">{isDark ? "Switch to light mode" : "Switch to dark mode"}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              id="settings-trigger"
              type="button"
              variant="outline"
              size="icon-lg"
              aria-label={`Settings (${isMac ? "⌘," : "Ctrl+,"})`}
              onClick={openSettings}
              className="max-[859px]:hidden"
            >
              <Icon name="settings" className="size-4" aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">Settings ({isMac ? "⌘," : "Ctrl+,"})</TooltipContent>
        </Tooltip>
      </header>

      <SearchCommandPalette />
    </>
  );
}

