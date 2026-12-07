import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { GetCurrentVersion } from "@/lib/wails-client";
import { UpdateBanner } from "./update-banner";
import { LogoMark } from "./logo-mark";
import { NAV_ITEMS, isPathActive, type NavItem } from "./nav-items";
import { Icon } from "@/components/ui/icon";
import { envBandClass } from "@/components/shared/env-tag";
import { useNavCounts, type NavCounts } from "@/hooks/use-nav-counts";
import { useActiveCluster } from "@/hooks/use-active-cluster";
import { ENVIRONMENTS } from "@/types/config";

const nf = new Intl.NumberFormat("en-US");

function ItemMeta({ id, counts }: { id: string; counts: NavCounts }) {
  const mono = "ml-auto font-mono text-xs tabular-nums text-muted-foreground";
  if (id === "topics" && counts.topics !== undefined) return <span className={mono}>{nf.format(counts.topics)}</span>;
  if (id === "consumers" && counts.activeGroups !== undefined) return <span className={mono}>{nf.format(counts.activeGroups)}</span>;
  if (id === "schemas" && counts.schemasConfigured === false) {
    return <span className="ml-auto text-xs text-muted-foreground">not set up</span>;
  }
  if (id === "monitoring" && counts.alerts > 0) {
    return (
      <span
        aria-label={`${counts.alerts} unread alerts`}
        className="ml-auto min-w-5 rounded-md bg-lag/15 px-1.5 text-center text-xs font-semibold tabular-nums text-lag [.light[data-style=tide]_&]:text-status-rebalancing-foreground"
      >
        {counts.alerts > 99 ? "99+" : counts.alerts}
      </span>
    );
  }
  return null;
}

function SideLink({ item, pathname, counts }: { item: NavItem; pathname: string; counts: NavCounts }) {
  const active = isPathActive(pathname, item.path);
  return (
    <Link
      to={item.path}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none transition-colors",
        "focus-visible:ring-2 focus-visible:ring-data",
        active
          ? "bg-raised font-semibold text-foreground shadow-[inset_0_-2px_0_var(--data)]"
          : "text-foreground-secondary hover:bg-raised/60 hover:text-foreground",
      )}
    >
      <Icon name={item.icon} tone={active ? "default" : "muted"} className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{item.label}</span>
      <ItemMeta id={item.id} counts={counts} />
    </Link>
  );
}

function EnvironmentCard() {
  const cluster = useActiveCluster();
  if (!cluster) return null;
  const label = ENVIRONMENTS.find((e) => e.value === cluster.environment)?.label ?? "Untagged";
  return (
    <div className="mx-0 flex flex-col gap-1 rounded-xl border border-border bg-card px-2.5 py-3">
      <span className="text-xs text-muted-foreground">Environment</span>
      <span className="flex items-center gap-2 text-sm font-medium text-foreground">
        <span aria-hidden className={cn("size-2 shrink-0 rounded-[2px]", envBandClass(cluster.environment) || "bg-muted-foreground")} />
        {label}, {cluster.readOnly ? "read-only" : "read and write"}
      </span>
    </div>
  );
}

export function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const counts = useNavCounts();

  // Fetch real version from Go backend (never changes during runtime)
  const { data: version = "dev" } = useQuery({
    queryKey: ["app-version"],
    queryFn: GetCurrentVersion,
    staleTime: Infinity,
  });

  let lastSection: NavItem["section"];

  return (
    <aside className="glass-sidebar hidden h-full w-[232px] shrink-0 flex-col min-[860px]:flex">
      <Link
        to="/"
        className="flex items-center gap-2.5 px-5 pb-3 pt-5 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-data"
      >
        <LogoMark className="h-[26px] w-[22px] shrink-0" />
        <span className="text-base font-semibold">Watermark</span>
      </Link>

      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3.5 py-1" aria-label="Main">
        {NAV_ITEMS.map((item) => {
          const heading = item.section !== lastSection ? item.section : undefined;
          lastSection = item.section;
          return (
            <div key={item.id} className="contents">
              {heading && <span className="px-2.5 pb-1 pt-3.5 text-xs text-muted-foreground">{heading}</span>}
              <SideLink item={item} pathname={pathname} counts={counts} />
            </div>
          );
        })}
      </nav>

      <div className="px-3.5 pb-3">
        <EnvironmentCard />
      </div>

      <UpdateBanner />

      <div className="border-t border-sidebar-border px-5 py-3">
        <span className="font-mono text-xs text-muted-foreground">{version}</span>
      </div>
    </aside>
  );
}
