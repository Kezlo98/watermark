import { useNavigate } from "@tanstack/react-router";
import { LagBar } from "@/components/shared/lag-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { useGroupDisplayName } from "@/hooks/use-group-display-name";
import { lagLevel } from "@/lib/lag";
import { cn, formatNumber } from "@/lib/utils";
import type { ConsumerGroup } from "@/types/kafka";

const TOP = 5;

interface GroupsByLagCardProps {
  /** Active groups sorted by lag, highest first. */
  active?: ConsumerGroup[];
  threshold: number;
}

export function GroupsByLagCard({ active, threshold }: GroupsByLagCardProps) {
  const navigate = useNavigate();
  const displayName = useGroupDisplayName();
  const top = active?.slice(0, TOP) ?? [];
  const max = top[0]?.totalLag ?? 0;

  return (
    <section aria-labelledby="groups-by-lag" className="glass-panel flex min-w-0 flex-col p-5">
      <div className="flex items-baseline justify-between gap-3 pb-2.5">
        <h2 id="groups-by-lag" className="text-[15px] font-semibold text-foreground">Groups by lag</h2>
        <span className="text-xs text-foreground-secondary">active only</span>
      </div>
      {!active ? (
        <div className="space-y-3 py-2">
          {Array.from({ length: TOP }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}
        </div>
      ) : top.length === 0 ? (
        <p className="py-6 text-sm text-foreground-secondary">No active consumer groups right now.</p>
      ) : (
        <ul>
          {top.map((g, i) => {
            const over = g.totalLag >= threshold;
            return (
              <li key={g.groupId} className="border-b border-border/60 last:border-b-0">
                <button
                  type="button"
                  onClick={() => navigate({ to: "/consumers/$groupId", params: { groupId: g.groupId } })}
                  className="grid w-full grid-cols-[24px_minmax(0,1fr)_90px] items-center gap-3 rounded-md px-1 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="font-mono text-xs tabular-nums text-foreground-secondary">{i + 1}</span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-foreground" title={g.groupId}>{displayName(g).title}</span>
                    <LagBar value={g.totalLag} max={max} level={lagLevel(g.totalLag)} tone={over ? "lag" : "data"} />
                  </span>
                  <span className={cn("text-right font-mono font-medium tabular-nums", over ? "text-lag" : "text-data")}>
                    {formatNumber(g.totalLag)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 text-[13px] text-foreground-secondary">
        <span className="tabular-nums">
          {active ? `Top ${Math.min(TOP, active.length)} of ${formatNumber(active.length)} active groups` : ""}
        </span>
        <button
          type="button"
          onClick={() => navigate({ to: "/consumers" })}
          className="rounded-sm font-medium text-data hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          See all groups
        </button>
      </div>
    </section>
  );
}
