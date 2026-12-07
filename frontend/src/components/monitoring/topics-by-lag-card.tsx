import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { GetAllGroupsLagDetail } from "@/lib/wails-client";
import { cn, formatNumber } from "@/lib/utils";

const TOP = 3;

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

  const top = ranked?.slice(0, TOP) ?? [];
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
        <ol>
          {top.map((t, i) => (
            <li
              key={t.topic}
              onClick={() => openTopic(t.topic)}
              className="grid cursor-pointer grid-cols-[24px_minmax(0,1fr)_130px] items-start gap-3 border-b border-border/60 px-1 py-2.5 last:border-b-0 hover:bg-raised/50"
            >
              <span className="pt-0.5 font-mono text-xs tabular-nums text-foreground-secondary">{i + 1}</span>
              <div className="flex min-w-0 flex-col gap-1">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); openTopic(t.topic); }}
                  className="w-fit max-w-full truncate rounded-sm text-left font-mono text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  title={t.topic}
                >
                  {t.topic}
                </button>
                {includeStale && i === 0 && t.staleDominates ? (
                  <>
                    <span className="text-[13px] text-foreground-secondary">
                      Read by {formatNumber(t.groups)} groups. Most of this lag is stale backlog from abandoned listeners and will never drain.
                    </span>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); navigate({ to: "/consumers", search: { tab: "stale" } }); }}
                      className="w-fit rounded-sm text-[13px] font-medium text-data hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Review stale groups
                    </button>
                  </>
                ) : (
                  <span className="text-xs tabular-nums text-foreground-secondary">
                    read by {formatNumber(t.readers)} {t.readers === 1 ? "group" : "groups"}
                  </span>
                )}
              </div>
              <span className={cn("text-right font-mono font-medium tabular-nums", i === 0 && includeStale && t.staleDominates ? "text-foreground-secondary" : "text-foreground")}>
                {formatNumber(t.lag)}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="pt-3 text-[13px] tabular-nums text-foreground-secondary">
        {ranked ? `Top ${Math.min(TOP, ranked.length)} of ${formatNumber(ranked.length)} topics` : ""}
      </div>
    </section>
  );
}
