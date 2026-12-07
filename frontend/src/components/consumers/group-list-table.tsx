import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { EmptyState } from "@/components/shared/empty-state";
import { LagBar } from "@/components/shared/lag-bar";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGroupDisplayName } from "@/hooks/use-group-display-name";
import { useReadOnly } from "@/hooks/use-read-only";
import { lagLevel } from "@/lib/lag";
import { cn, formatNumber } from "@/lib/utils";
import { useLagAlertsStore } from "@/store/lag-alerts";
import { useSettingsStore } from "@/store/settings";
import type { ConsumerGroup, ConsumerGroupState } from "@/types/kafka";
import { AlertIndicator } from "./alert-indicator";
import { ClearLagDialog, type ClearLagTarget } from "./clear-lag-dialog";
import { ConsumerActionDropdown } from "./consumer-action-dropdown";
import { lagToneClass } from "./lag-tone";
import { STATE_VARIANT } from "./state-variant";

export const PAGE_SIZE = 50;

interface GroupListTableProps {
  rows: ConsumerGroup[];
  /** Highest lag in `rows`; rows are expected sorted by lag, descending. */
  maxLag: number;
  stale: boolean;
  page: number;
  onPageChange: (page: number) => void;
  loading: boolean;
  /** true when the tab has groups but the filters hide them all. */
  filtered: boolean;
}

const TH = "px-5 py-3 text-left text-xs font-medium text-muted-foreground";

export function GroupListTable({ rows, maxLag, stale, page, onPageChange, loading, filtered }: GroupListTableProps) {
  const navigate = useNavigate();
  const display = useGroupDisplayName();
  const naming = useSettingsStore((s) => s.groupNaming);
  const alerts = useLagAlertsStore((s) => s.alerts);
  const isReadOnly = useReadOnly();
  const [clearTarget, setClearTarget] = useState<ClearLagTarget | null>(null);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * PAGE_SIZE;
  const visible = rows.slice(start, start + PAGE_SIZE);
  const noun = stale ? "stale" : "active";

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <table className="w-full table-fixed">
        <caption className="sr-only">{`Consumer groups, ${noun}, highest lag first`}</caption>
        <thead>
          <tr>
            <th scope="col" className={TH}>Group and topic</th>
            <th scope="col" className={cn(TH, "w-36")}>State</th>
            <th scope="col" className={cn(TH, "w-24 text-right")}>Members</th>
            <th scope="col" className={cn(TH, "w-[22rem] text-right")}>Lag, highest first</th>
            <th scope="col" className="w-14"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 8 }, (_, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="px-5 py-3.5"><Skeleton className="h-4 w-56" /><Skeleton className="mt-2 h-3 w-40" /></td>
                  <td className="px-5"><Skeleton className="h-4 w-16" /></td>
                  <td className="px-5"><Skeleton className="ml-auto h-4 w-6" /></td>
                  <td className="px-5"><Skeleton className="ml-auto h-4 w-48" /></td>
                  <td />
                </tr>
              ))
            : visible.map((g) => {
                const { title } = display(g);
                const topics = (g.topics ?? []).join(", ");
                const canClear = g.totalLag > 0 && !isReadOnly;
                const open = () => navigate({ to: "/consumers/$groupId", params: { groupId: g.groupId } });
                return (
                  <tr
                    key={g.groupId}
                    onClick={open}
                    className="cursor-pointer border-t border-border transition-colors hover:bg-raised/60 focus-within:bg-raised/60"
                  >
                    <td className="px-5 py-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <Link
                          to="/consumers/$groupId"
                          params={{ groupId: g.groupId }}
                          title={g.groupId}
                          onClick={(e) => e.stopPropagation()}
                          className={cn(
                            "min-w-0 truncate rounded-sm text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            stale ? "text-foreground-secondary" : "text-foreground",
                          )}
                        >
                          {title}
                        </Link>
                        <AlertIndicator groupId={g.groupId} alerts={alerts} />
                      </div>
                      <div className="mt-0.5 flex min-w-0 font-mono text-xs text-muted-foreground">
                        {naming === "friendly" && <span className="max-w-[22ch] truncate">{g.groupId}</span>}
                        {naming === "friendly" && topics && <span className="shrink-0 whitespace-pre"> · </span>}
                        {topics && <span className="truncate">{topics}</span>}
                      </div>
                    </td>
                    <td className="px-5">
                      <StatusBadge
                        status={STATE_VARIANT[g.state as ConsumerGroupState] ?? "empty"}
                        label={g.state}
                      />
                    </td>
                    <td className="px-5 text-right font-mono text-sm tabular-nums text-muted-foreground">{g.members}</td>
                    <td className="px-5">
                      <div className="flex items-center justify-end gap-4">
                        <LagBar
                          value={g.totalLag}
                          max={maxLag}
                          level={lagLevel(g.totalLag)}
                          stale={stale || g.totalLag === 0}
                          tone={lagLevel(g.totalLag) === "ok" ? "data" : "lag"}
                          className="w-44"
                        />
                        <span
                          className={cn(
                            "w-16 text-right font-mono text-sm font-medium tabular-nums",
                            stale ? "text-muted-foreground" : lagToneClass(g.totalLag),
                          )}
                        >
                          {formatNumber(g.totalLag)}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 text-right" onClick={(e) => e.stopPropagation()}>
                      <ConsumerActionDropdown
                        compact
                        groupId={g.groupId}
                        canClearLag={canClear}
                        onClearLag={
                          isReadOnly
                            ? undefined
                            : () => setClearTarget({ type: "group", groupId: g.groupId, groupState: g.state, totalLag: g.totalLag })
                        }
                      />
                    </td>
                  </tr>
                );
              })}
        </tbody>
      </table>

      {!loading && rows.length === 0 && (
        <EmptyState
          icon="users"
          title={filtered ? "No groups match these filters" : `No ${noun} groups`}
          description={filtered ? "Try a different state or clear the filter." : undefined}
        />
      )}

      {!loading && rows.length > 0 && (
        <div className="flex items-center justify-between border-t border-border px-5 py-3">
          <p className="text-sm text-foreground-secondary tabular-nums" aria-live="polite">
            {`${formatNumber(start + 1)} to ${formatNumber(start + visible.length)} of ${formatNumber(rows.length)} ${noun} groups`}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" disabled={current <= 1} onClick={() => onPageChange(current - 1)}>Previous</Button>
            <Button variant="outline" disabled={current >= pageCount} onClick={() => onPageChange(current + 1)}>Next</Button>
          </div>
        </div>
      )}

      <ClearLagDialog target={clearTarget} onClose={() => setClearTarget(null)} />
    </div>
  );
}
