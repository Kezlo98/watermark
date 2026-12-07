import { useMemo, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { GroupListTable } from "@/components/consumers/group-list-table";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useGroupDisplayName } from "@/hooks/use-group-display-name";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { splitActiveStale } from "@/lib/lag";
import { GetConsumerGroups } from "@/lib/wails-client";
import { cn, formatNumber } from "@/lib/utils";
import { useSettingsStore } from "@/store/settings";

type Tab = "active" | "stale";

const ANY = "any";
const ANONYMOUS_PREFIX = "anonymous.";

export function ConsumersPage() {
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { tab?: unknown };
  const tab: Tab = search.tab === "stale" ? "stale" : "active";
  const naming = useSettingsStore((s) => s.groupNaming);
  const display = useGroupDisplayName();

  const { data: groups, isError, error, refetch, isFetching } = useKafkaQuery(["consumer-groups"], GetConsumerGroups);

  const [query, setQuery] = useState("");
  const [state, setState] = useState(ANY);
  const [page, setPage] = useState(1);

  const { active, stale } = useMemo(() => splitActiveStale(groups ?? []), [groups]);
  const tabGroups = tab === "stale" ? stale : active;

  const states = useMemo(() => [...new Set(tabGroups.map((g) => g.state))].sort(), [tabGroups]);
  // A state picked on the other tab may not exist here; fall back to Any rather than an empty list.
  const stateFilter = states.includes(state) ? state : ANY;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tabGroups
      .filter((g) => stateFilter === ANY || g.state === stateFilter)
      .filter(
        (g) =>
          !q ||
          [g.groupId, display(g).title, ...(g.topics ?? [])].some((s) => s.toLowerCase().includes(q)),
      )
      .sort((a, b) => b.totalLag - a.totalLag);
  }, [tabGroups, stateFilter, query, display]);

  const anonymousNote = useMemo(() => {
    if (naming !== "friendly" || tabGroups.length === 0) return null;
    const anon = tabGroups.filter((g) => g.groupId.startsWith(ANONYMOUS_PREFIX));
    if (anon.length * 2 <= tabGroups.length) return null;
    const counts = new Map<string, number>();
    for (const g of anon) for (const t of g.topics ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return { topic: top && top[1] * 2 > anon.length ? top[0] : null };
  }, [naming, tabGroups]);

  const setTab = (next: Tab) => {
    setPage(1);
    navigate({ to: "/consumers", search: { tab: next } as never, replace: true });
  };

  const loading = !groups && !isError;

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Consumer groups" />
        <EmptyState
          icon="alert-circle"
          title="Could not load consumer groups"
          description={error instanceof Error ? error.message : String(error)}
          action={<Button variant="outline" onClick={() => refetch()} disabled={isFetching}>Retry</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Consumer groups"
        description={
          loading ? (
            <Skeleton className="h-4 w-96" />
          ) : (
            `${formatNumber(active.length)} active and ${formatNumber(stale.length)} stale. Stale groups have no members and are left out of lag totals.`
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Group status" className="inline-flex rounded-lg border border-border bg-card p-1">
          {(["active", "stale"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              id={`groups-tab-${t}`}
              aria-selected={tab === t}
              aria-controls="groups-panel"
              onClick={() => setTab(t)}
              className={cn(
                "rounded-md px-3 py-1 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                tab === t ? "bg-raised text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t === "active" ? "Active" : "Stale"}{" "}
              <span className="tabular-nums text-muted-foreground">
                {groups ? formatNumber(t === "active" ? active.length : stale.length) : ""}
              </span>
            </button>
          ))}
        </div>
        <SearchInput
          value={query}
          onChange={(v) => {
            setQuery(v);
            setPage(1);
          }}
          placeholder="Filter by group ID or topic"
          className="w-full max-w-md flex-1"
        />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span id="groups-state-label">State</span>
          <Select
            value={stateFilter}
            onValueChange={(v) => {
              setState(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-36" aria-labelledby="groups-state-label">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Any</SelectItem>
              {states.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {anonymousNote && (
        <p className="text-sm text-foreground-secondary">
          Most groups here are anonymous{" "}
          {anonymousNote.topic ? <code className="font-mono text-foreground">{anonymousNote.topic}</code> : null}
          {anonymousNote.topic ? " " : ""}listeners, one per app instance. They are shown by their ID prefix.
        </p>
      )}

      <div role="tabpanel" id="groups-panel" aria-labelledby={`groups-tab-${tab}`}>
        <GroupListTable
          rows={rows}
          maxLag={rows[0]?.totalLag ?? 0}
          stale={tab === "stale"}
          page={page}
          onPageChange={setPage}
          loading={loading}
          filtered={tabGroups.length > 0}
        />
      </div>
    </div>
  );
}
