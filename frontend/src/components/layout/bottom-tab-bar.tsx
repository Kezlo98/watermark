import { Link, useRouterState } from "@tanstack/react-router";
import { DotsThree } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";
import { useSettingsStore } from "@/store/settings";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NAV_ITEMS, isPathActive } from "./nav-items";

const TAB_IDS = ["overview", "topics", "consumers", "monitoring"];
const tabBase =
  "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-data";

/** Replaces the sidebar below 860px; Schemas and Preferences live under "More". */
export function BottomTabBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const openSettings = useSettingsStore((s) => s.openSettings);
  const schemas = NAV_ITEMS.find((i) => i.id === "schemas")!;
  const schemasActive = isPathActive(pathname, schemas.path);

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 flex h-16 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] min-[860px]:hidden"
    >
      {NAV_ITEMS.filter((i) => TAB_IDS.includes(i.id)).map((item) => {
        const active = isPathActive(pathname, item.path);
        return (
          <Link
            key={item.id}
            to={item.path}
            aria-current={active ? "page" : undefined}
            className={cn(
              tabBase,
              active
                ? "font-semibold text-foreground shadow-[inset_0_2px_0_var(--data)]"
                : "text-foreground-secondary",
            )}
          >
            <Icon name={item.icon} tone={active ? "default" : "muted"} className="size-[18px]" aria-hidden />
            <span>{item.tabLabel}</span>
          </Link>
        );
      })}

      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(tabBase, "text-foreground-secondary", schemasActive && "text-foreground shadow-[inset_0_2px_0_var(--data)]")}
        >
          <DotsThree weight="bold" className="size-[18px] text-muted-foreground" aria-hidden />
          <span>More</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="min-w-[200px]">
          <DropdownMenuItem asChild className="min-h-11">
            <Link to={schemas.path} aria-current={schemasActive ? "page" : undefined}>
              <Icon name={schemas.icon} className="size-4" aria-hidden />
              Schemas
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={openSettings} className="min-h-11">
            <Icon name="settings" className="size-4" aria-hidden />
            Preferences
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
