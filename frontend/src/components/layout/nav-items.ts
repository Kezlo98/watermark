import type { IconName } from "@/lib/icon-map";

export interface NavItem {
  id: string;
  label: string;
  /** Short label for the bottom tab bar. */
  tabLabel: string;
  icon: IconName;
  path: string;
  section?: "Data" | "Consumption";
}

export const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", tabLabel: "Overview", icon: "bar-chart", path: "/" },
  { id: "topics", label: "Topics", tabLabel: "Topics", icon: "layers", path: "/topics", section: "Data" },
  { id: "schemas", label: "Schemas", tabLabel: "Schemas", icon: "file-code", path: "/schemas", section: "Data" },
  { id: "consumers", label: "Consumer groups", tabLabel: "Groups", icon: "users", path: "/consumers", section: "Consumption" },
  { id: "monitoring", label: "Monitoring", tabLabel: "Monitoring", icon: "activity", path: "/monitoring", section: "Consumption" },
];

export function isPathActive(pathname: string, path: string): boolean {
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}
