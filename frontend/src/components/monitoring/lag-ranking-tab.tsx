import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionTitle } from "@/components/shared/section-title";
import { LagFigure } from "@/components/consumers/lag-figure";
import { LagShareBar } from "./lag-share-bar";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { useReadOnly } from "@/hooks/use-read-only";
import { useRankingConfig } from "@/hooks/use-ranking-config";
import { useSettingsStore } from "@/store/settings";
import { GetAllGroupsLagDetail } from "@/lib/wails-client";
import { globMatch } from "@/lib/glob-match";
import { RankingConfigPanel } from "./ranking-config-panel";
import { RowContextMenu, type RowContextMenuItem } from "@/components/shared/row-context-menu";
import { ClearLagDialog, type ClearLagTarget } from "@/components/consumers/clear-lag-dialog";
import { cn, copyToClipboard, formatNumber } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import type { TopicLagSummary } from "@/types/lag-alerts";

function shouldShowTopic(
  topic: string,
  lag: number,
  config: { minLag: number; excludeGlobs: string[]; includeExact: string[] },
): boolean {
  if (lag < config.minLag) return false;
  if (config.includeExact.includes(topic)) return true;
  for (const glob of config.excludeGlobs) {
    if (globMatch(topic, glob)) return false;
  }
  return true;
}

/** Ranking tab — topic lag leaderboard with filter config. */
export function LagRankingTab() {
  const navigate = useNavigate();
  const clusterId = useSettingsStore((s) => s.activeClusterId);
  const { config, updateConfig } = useRankingConfig(clusterId);
  const [showFilters, setShowFilters] = useState(false);
  const [clearTarget, setClearTarget] = useState<ClearLagTarget | null>(null);
  const isReadOnly = useReadOnly();

  const { data: topicLags } = useKafkaQuery<TopicLagSummary[]>(
    ["all-groups-lag-detail"],
    GetAllGroupsLagDetail as () => Promise<TopicLagSummary[]>,
    { refetchInterval: false },
  );

  const filtered = useMemo(() => {
    if (!topicLags) return [];
    return topicLags
      .filter((t) => shouldShowTopic(t.topic, t.totalLag, config))
      .sort((a, b) => b.totalLag - a.totalLag);
  }, [topicLags, config]);
  const maxLag = filtered[0]?.totalLag ?? 0;

  // Outlier annotation: when the top topic's lag dwarfs the runner-up
  // (≥10×), say so — a 300× gap with no comment is the chart staying
  // silent exactly where it should speak.
  const outlier = useMemo(() => {
    if (filtered.length < 2) return null;
    const [top, second] = filtered;
    if (second.totalLag <= 0) return null;
    const ratio = top.totalLag / second.totalLag;
    if (ratio < 10) return null;
    return { topic: top.topic, lag: top.totalLag, ratio: Math.round(ratio) };
  }, [filtered]);

  return (
    <div className="flex flex-col gap-3 h-[256px] min-w-0">
      <div className="flex justify-between items-center text-xs shrink-0">
        <SectionTitle>Topic lag ranking</SectionTitle>
        <Popover open={showFilters} onOpenChange={setShowFilters}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className={cn("h-7 text-xs gap-1.5", showFilters && "bg-secondary text-foreground")}
            >
              <Icon name="filter" className="size-3" />
              Filter config
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[400px] p-0 border-border bg-popover">
            <RankingConfigPanel config={config} onUpdate={updateConfig} />
          </PopoverContent>
        </Popover>
      </div>

      {!topicLags ? (
        <div className="glass-panel flex-1 flex items-center justify-center">
          <EmptyState
            compact
            icon="trophy"
            title="No cluster connected"
            description="Connect to a cluster to view topic lag ranking."
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-panel flex-1 flex items-center justify-center">
          <EmptyState
            compact
            icon="trophy"
            title="No topics match"
            description="No topics match the current filters."
          />
        </div>
      ) : (
        <div className="glass-panel flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="overflow-y-auto overflow-x-hidden flex-1 min-h-0">
            <table className="w-full table-fixed text-sm">
              <thead>
                <tr className="h-8 border-b border-border text-xs text-muted-foreground">
                  <th className="px-2 text-center font-medium w-8">#</th>
                  <th className="px-2 text-left font-medium">Topic</th>
                  <th className="px-2 text-right font-medium w-24">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="inline-flex items-center gap-1 cursor-help">
                          Total lag
                          <Icon name="info" tone="muted" className="size-3" />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs text-xs">
                        Thresholds: &lt;1K normal, 1K–10K elevated (amber), &gt;10K high (red).
                      </TooltipContent>
                    </Tooltip>
                  </th>
                  <th className="px-2 text-right font-medium w-16">Groups</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 5).map((t, idx) => {
                  const contextItems: RowContextMenuItem[] = [
                    {
                      label: "Copy topic name",
                      icon: "copy",
                      onSelect: () => copyToClipboard(t.topic, "Topic Name"),
                    },
                  ];
                  if (!isReadOnly) {
                    contextItems.push({
                      label: "Clear all topic lag",
                      icon: "trash",
                      variant: "destructive",
                      disabled: t.totalLag <= 0,
                      separatorBefore: true,
                      onSelect: () =>
                        setClearTarget({
                          type: "topic",
                          topicName: t.topic,
                          totalLag: t.totalLag,
                          groupCount: t.groups,
                        }),
                    });
                  }

                  return (
                    <RowContextMenu key={t.topic} items={contextItems}>
                      <tr
                        onClick={() =>
                          navigate({
                            to: "/topics/$topicId",
                            params: { topicId: t.topic },
                          })
                        }
                        className="h-10 border-b border-border cursor-pointer hover:bg-secondary transition-colors"
                      >
                        <td className="px-2 text-center text-muted-foreground font-mono text-xs">
                          {idx + 1}
                        </td>
                        <td className="px-2 min-w-0">
                          <span className="block truncate font-mono text-foreground" title={t.topic}>
                            {t.topic}
                          </span>
                        </td>
                        <td className="px-2 text-right font-mono whitespace-nowrap">
                          <LagFigure lag={t.totalLag} />
                          <LagShareBar lag={t.totalLag} maxLag={maxLag} />
                        </td>
                        <td className="px-2 text-right text-muted-foreground font-mono tabular-nums whitespace-nowrap">
                          {t.groups}
                        </td>
                      </tr>
                    </RowContextMenu>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 text-xs text-muted-foreground border-t border-border shrink-0">
            Showing top {Math.min(filtered.length, 5)} of {topicLags?.length ?? 0} topics
            {outlier && (
              <span className="text-status-rebalancing-foreground dark:text-status-rebalancing">
                {" "}· Outlier <span className="font-mono text-foreground truncate inline-block max-w-[220px] align-bottom" title={outlier.topic}>{outlier.topic}</span> at {formatNumber(outlier.lag)}, {outlier.ratio}× the next topic
              </span>
            )}
          </div>
        </div>
      )}
      <ClearLagDialog
        target={clearTarget}
        onClose={() => setClearTarget(null)}
      />
    </div>
  );
}
