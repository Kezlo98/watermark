export type LagLevel = "ok" | "warn" | "critical";

export const LAG_WARN_THRESHOLD = 1_000;
export const LAG_CRITICAL_THRESHOLD = 10_000;

export function lagLevel(lag: number): LagLevel {
  if (lag > LAG_CRITICAL_THRESHOLD) return "critical";
  if (lag >= LAG_WARN_THRESHOLD) return "warn";
  return "ok";
}

/** Minimal group shape the helpers need; topics are optional (not on the list DTO). */
export interface GroupLike {
  groupId: string;
  state: string;
  totalLag: number;
  topics?: readonly string[];
}

// Same rule the dashboard used: Empty/Dead groups are stale and excluded from totals.
export function isStaleGroup(g: Pick<GroupLike, "state">): boolean {
  return g.state === "Empty" || g.state === "Dead";
}

export function splitActiveStale<T extends Pick<GroupLike, "state">>(groups: readonly T[]): { active: T[]; stale: T[] } {
  const active: T[] = [];
  const stale: T[] = [];
  for (const g of groups) (isStaleGroup(g) ? stale : active).push(g);
  return { active, stale };
}

export function activeTotalLag(groups: readonly Pick<GroupLike, "state" | "totalLag">[]): number {
  return groups.reduce((sum, g) => (isStaleGroup(g) ? sum : sum + g.totalLag), 0);
}

const ANONYMOUS_PREFIX = "anonymous.";

/** title = primary label, subtitle = secondary mono line (undefined when none). */
export function groupDisplayName(
  g: Pick<GroupLike, "groupId" | "topics">,
  naming: "friendly" | "raw",
): { title: string; subtitle?: string } {
  const topics = g.topics ?? [];
  if (naming === "raw") {
    return { title: g.groupId, subtitle: topics.length ? topics.join(", ") : undefined };
  }
  if (!g.groupId.startsWith(ANONYMOUS_PREFIX)) return { title: g.groupId };
  // Strip uuid dashes so the 8 chars are the leading hex block
  const short = g.groupId.slice(ANONYMOUS_PREFIX.length).replace(/-/g, "").slice(0, 8);
  const title = topics.length === 1 ? `${topics[0]} listener ${short}` : `Anonymous listener ${short}`;
  return { title, subtitle: g.groupId };
}
