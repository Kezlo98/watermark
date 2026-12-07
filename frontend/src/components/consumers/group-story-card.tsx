import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatNumber } from "@/lib/utils";
import type { OffsetsSummary } from "./group-offsets";

interface GroupStoryCardProps {
  state: string;
  members: number;
  summary: OffsetsSummary;
}

function story({ state, members, summary }: GroupStoryCardProps): { headline: string; body: string } {
  const lag = formatNumber(summary.totalLag);
  if (summary.totalLag === 0) {
    return { headline: "Fully caught up", body: "Every partition is committed up to its high watermark." };
  }
  if (members === 0) {
    return {
      headline: "Nobody is reading this backlog",
      body: `${lag} messages are waiting, but the group has no members. The lag stays until an app instance with this group ID rejoins. If that instance is gone for good, delete the group to drop it from lag totals.`,
    };
  }
  if (state === "Rebalancing") {
    return {
      headline: "Group is rebalancing",
      body: `${lag} messages are waiting while partitions are reassigned. Lag usually drops once the rebalance settles.`,
    };
  }
  return {
    headline: "Consumers are catching up",
    body: `${lag} messages are waiting across ${formatNumber(members)} ${members === 1 ? "member" : "members"}. Lag falls as they commit offsets; if it keeps growing, check the consumers.`,
  };
}

export function GroupStoryCardSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <Skeleton className="h-5 w-64" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
    </div>
  );
}

export function GroupStoryCard(props: GroupStoryCardProps) {
  const { summary } = props;
  const { headline, body } = story(props);
  const range =
    summary.topicCount > 1
      ? "all topics"
      : summary.firstPartition === summary.lastPartition
        ? `partition ${summary.firstPartition}`
        : `partitions ${summary.firstPartition} to ${summary.lastPartition}`;
  return (
    <section aria-label="Lag summary" className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-border bg-card px-6 py-5">
      <div className="max-w-xl">
        <h2 className="text-base font-semibold text-foreground">{headline}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-foreground-secondary">{body}</p>
      </div>
      <dl className="flex gap-10">
        <div>
          <dt className="text-sm text-foreground-secondary">Total lag</dt>
          <dd className={cn("mt-1 text-4xl font-semibold tabular-nums", summary.totalLag > 0 ? "text-lag" : "text-foreground")}>
            {formatNumber(summary.totalLag)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-foreground-secondary">{`Consumed, ${range}`}</dt>
          <dd className="mt-1 text-4xl font-semibold tabular-nums text-foreground">{summary.consumedPct.toFixed(1)}%</dd>
        </div>
      </dl>
    </section>
  );
}
