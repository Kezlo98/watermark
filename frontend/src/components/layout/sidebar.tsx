import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { GetCurrentVersion } from "@/lib/wails-client";
import { UpdateBanner } from "./update-banner";
import { LogoMark } from "./logo-mark";
import { useLagAlertsStore } from "@/store/lag-alerts";
import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/lib/icon-map";

interface NavItem {
  id: string;
  label: string;
  icon: IconName;
  path: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", icon: "bar-chart", path: "/" },
  { id: "topics", label: "Topics", icon: "layers", path: "/topics" },
  { id: "consumers", label: "Consumers", icon: "users", path: "/consumers" },
  { id: "monitoring", label: "Monitoring", icon: "alert-triangle", path: "/monitoring" },
  { id: "schemas", label: "Schemas", icon: "file-code", path: "/schemas" },
];

export function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { unreadCount, alerts } = useLagAlertsStore();
  const hasCritical = alerts.some(
    (a) => !a.resolved && !a.read && a.level === "critical",
  );

  // Fetch real version from Go backend (never changes during runtime)
  const { data: version = "dev" } = useQuery({
    queryKey: ["app-version"],
    queryFn: GetCurrentVersion,
    staleTime: Infinity,
  });

  const isActive = (path: string) => {
    if (path === "/") return pathname === "/";
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  return (
    <aside className="glass-sidebar w-[264px] h-screen flex flex-col shrink-0">
      <div className="flex items-center gap-2.5 h-14 px-6 shrink-0">
        <LogoMark className="size-6 shrink-0 text-primary" />
        <span className="text-base font-medium text-foreground">Watermark</span>
      </div>

      <nav className="flex-1 px-3 py-2" aria-label="Main navigation">
        <div className="flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.path);
            const isMonitoringCritical = item.id === "monitoring" && hasCritical;
            let tone: "default" | "danger" | "muted" = "muted";
            if (active) tone = "default";
            else if (isMonitoringCritical) tone = "danger";
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={(e) => {
                  e.currentTarget.blur();
                  navigate({ to: item.path });
                }}
                className={cn(
                  "group flex items-center gap-2.5 h-9 px-3 rounded-lg text-sm border transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.98] w-full text-left outline-none",
                  "focus-visible:ring-2 focus-visible:ring-ring/60",
                  active
                    ? "bg-sidebar-accent border-border text-foreground font-medium "
                    : "border-transparent text-foreground-secondary hover:text-foreground hover:bg-sidebar-accent/60"
                )}
              >
                <Icon name={item.icon} tone={tone} className="size-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.id === "monitoring" && unreadCount > 0 && (
                  <span className={cn(
                    "ml-auto flex items-center justify-center min-w-5 h-5 px-1.5 rounded-md bg-semantic-red/15 text-semantic-red text-xs font-mono tabular-nums",
                    hasCritical && "animate-pulse",
                  )}>
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Update banner (rendered above version footer) */}
      <UpdateBanner />

      {/* Version footer */}
      <div className="px-6 py-4 border-t border-border">
        <span className="text-xs font-mono text-muted-foreground">{version}</span>
      </div>
    </aside>
  );
}

