import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { LagBar } from "@/components/shared/lag-bar";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { GetAllGroupsLagDetail } from "@/lib/wails-client";
import { lagLevel } from "@/lib/lag";
import { cn, formatNumber } from "@/lib/utils";

const TOP = 5;

export function TopicsByLagCard() {
  const navigate = useNavigate();
  // Off by default so abandoned groups do not inflate the ranking.
  const [includeStale, setIncludeStale] = useState(false);
  const { data: topicLags } = useKafkaQuery(
    ["all-groups-lag-detail"],
    async () => (await GetAllGroupsLagDetail()) ?? [],
    { refetchInterval: false },
  );

  const ranked = useMemo(() => {
    if (!topicLags) return undefined;
    return topicLags
      .map((t) => ({
        topic: t.topic,
        lag: includeStale ? t.totalLag : t.activeLag,
        readers: includeStale ? t.groups : t.activeGroups,
        staleDominates: t.staleLag > t.activeLag && t.groups > t.activeGroups,
        groups: t.groups,
      }))
      .filter((t) => t.readers > 0)
      .sort((a, b) => b.lag - a.lag || a.topic.localeCompare(b.topic));
  }, [topicLags, includeStale]);

  const top = (ranked?.slice(0, TOP) ?? []).map((t, i) => ({ ...t, rank: i + 1 }));
  const max = top[0]?.lag ?? 0;
  const openTopic = (topicId: string) => navigate({ to: "/topics/$topicId", params: { topicId } });

  return (
    <section aria-labelledby="topics-by-lag" className="glass-panel flex min-w-0 flex-col p-5">
      <div className="flex items-baseline justify-between gap-3 pb-2.5">
        <h2 id="topics-by-lag" className="text-[15px] font-semibold text-foreground">Topics by lag</h2>
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-foreground-secondary">
          <Checkbox checked={includeStale} onCheckedChange={(v) => setIncludeStale(v === true)} />
          Include stale groups
        </label>
      </div>
      {!ranked ? (
        <div className="space-y-3 py-2">
          {Array.from({ length: TOP }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
        </div>
      ) : top.length === 0 ? (
        <p className="py-6 text-sm text-foreground-secondary">No topics have consumer lag data right now.</p>
      ) : (
        <ul>
          {top.map((t) => {
            const note = includeStale && t.staleDominates;
            return (
              <li key={t.topic} className="border-b border-border/60 last:border-b-0">
                <button
                  type="button"
                  onClick={() => openTopic(t.topic)}
                  className="grid w-full grid-cols-[24px_minmax(0,1fr)_90px] items-center gap-3 rounded-md px-1 py-2.5 text-left hover:bg-raised/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="font-mono text-xs tabular-nums text-foreground-secondary">{t.rank}</span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="truncate font-mono text-foreground" title={t.topic}>{t.topic}</span>
                    <LagBar value={t.lag} max={max} level={lagLevel(t.lag)} tone="data" />
                  </span>
                  <span className={cn("text-right font-mono font-medium tabular-nums", note ? "text-foreground-secondary" : "text-data")}>
                    {formatNumber(t.lag)}
                  </span>
                </button>
                {note && (
                  <div className="flex flex-wrap items-center gap-x-2 pb-2.5 pl-[36px] text-[13px] text-foreground-secondary">
                    <span>Read by {formatNumber(t.groups)} groups, mostly stale backlog that will never drain.</span>
                    <button
                      type="button"
                      onClick={() => navigate({ to: "/consumers", search: { tab: "stale" } })}
                      className="rounded-sm font-medium text-data hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Review stale groups
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 text-[13px] text-foreground-secondary">
        <span className="tabular-nums">
          {ranked ? `Top ${Math.min(TOP, ranked.length)} of ${formatNumber(ranked.length)} topics` : ""}
        </span>
        <button
          type="button"
          onClick={() => navigate({ to: "/topics" })}
          className="rounded-sm font-medium text-data hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          See all topics
        </button>
      </div>
    </section>
  );
}
