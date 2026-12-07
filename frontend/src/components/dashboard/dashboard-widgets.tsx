import { useNavigate } from "@tanstack/react-router";
import { LagBar } from "@/components/shared/lag-bar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGroupDisplayName } from "@/hooks/use-group-display-name";
import { lagLevel } from "@/lib/lag";
import { cn, formatBytes, formatCompact, formatNumber } from "@/lib/utils";
import type { ConsumerGroup } from "@/types/kafka";
import { ANONYMOUS_PREFIX, type useOverviewData } from "./overview-data";

type Overview = ReturnType<typeof useOverviewData>;
type Derived = NonNullable<Overview["derived"]>;

const MAX_FALLING = 5;
const MAX_STALE = 3;

function Mono({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-mono", className)}>{children}</span>;
}

function plural(n: number, one: string, many: string) {
  return `${formatNumber(n)} ${n === 1 ? one : many}`;
}

export function OverviewHeading({ clusterName, derived }: { clusterName?: string; derived?: Derived }) {
  const falling = derived?.falling.length ?? 0;
  const { fallingTopic, fallingTopicCount } = derived ?? {};
  return (
    <div className="space-y-3">
      <p className="text-sm text-foreground-secondary">Overview{clusterName ? ` of ${clusterName}` : ""}</p>
      {!derived ? (
        <Skeleton className="h-16 w-full max-w-xl" />
      ) : (
        <h1 className="max-w-3xl text-3xl sm:text-4xl font-semibold leading-tight tracking-tight text-foreground">
          {falling === 0 ? (
            "Everything is caught up."
          ) : (
            <>
              {falling === 1 ? "1 group is" : `${formatNumber(falling)} groups are`} falling behind
              {fallingTopic && (
                <>
                  {" on "}
                  <Mono className="text-lag">{fallingTopic}</Mono>
                  {fallingTopicCount && fallingTopicCount > 1 ? ` and ${fallingTopicCount - 1} more` : ""}
                </>
              )}
              . Everything else is caught up.
            </>
          )}
        </h1>
      )}
    </div>
  );
}

function groupSubtitle(g: ConsumerGroup): string {
  const topics = g.topics.length > 2 ? `${g.topics.slice(0, 2).join(", ")} +${g.topics.length - 2}` : g.topics.join(", ");
  const parts = [topics, g.groupId.startsWith(ANONYMOUS_PREFIX) ? "anonymous group" : ""].filter(Boolean);
  return parts.length ? parts.join(", ") : "consumer group";
}

export function FallingBehindCard({ derived, threshold, className }: { derived?: Derived; threshold: number; className?: string }) {
  const navigate = useNavigate();
  const displayName = useGroupDisplayName();
  const top = derived?.active.slice(0, MAX_FALLING) ?? [];
  const max = top[0]?.totalLag ?? 0;

  return (
    <section className={cn("glass-panel p-6 flex flex-col gap-4 min-w-0", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">Falling behind</h2>
        <button
          type="button"
          onClick={() => navigate({ to: "/consumers" })}
          className="text-sm text-data hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          All groups
        </button>
      </div>
      {!derived ? (
        <div className="space-y-4">
          {Array.from({ length: MAX_FALLING }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : top.length === 0 ? (
        <p className="py-6 text-sm text-foreground-secondary">No active consumer groups right now.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {top.map((g) => {
            const over = g.totalLag >= threshold;
            return (
              <li key={g.groupId}>
                <button
                  type="button"
                  onClick={() => navigate({ to: "/consumers/$groupId", params: { groupId: g.groupId } })}
                  className="block w-full rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-semibold text-foreground">{displayName(g).title}</span>
                    <Mono className={cn("shrink-0 text-sm tabular-nums", over ? "text-lag" : "text-data")}>
                      {formatNumber(g.totalLag)}
                    </Mono>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-foreground-secondary">{groupSubtitle(g)}</p>
                  <LagBar className="mt-2" value={g.totalLag} max={max} level={lagLevel(g.totalLag)} tone={over ? "lag" : "data"} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function StripItem({ children }: { children: React.ReactNode }) {
  return <span className="text-sm text-foreground-secondary tabular-nums">{children}</span>;
}

export function StatsStrip({ data, schemasMissing }: { data: Overview; schemasMissing: boolean }) {
  const navigate = useNavigate();
  const { health, topicStats, derived } = data;
  const largest = topicStats?.largest;
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-2 px-1">
      {health && (
        <StripItem>
          <b className={cn("font-semibold", health.brokersOnline < health.brokersTotal ? "text-semantic-red" : "text-foreground")}>
            {formatNumber(health.brokersOnline)} of {formatNumber(health.brokersTotal)}
          </b>{" "}
          brokers online
        </StripItem>
      )}
      {topicStats && (
        <StripItem>
          <b className="font-semibold text-foreground">{plural(topicStats.count, "topic", "topics")}</b>,{" "}
          {formatBytes(topicStats.size)} on disk
        </StripItem>
      )}
      {largest && largest.size > 0 && (
        <StripItem>
          <span className="inline-flex max-w-full items-baseline gap-1.5">
            Largest: <Mono className="max-w-[16rem] truncate text-foreground">{largest.name}</Mono> {formatBytes(largest.size)}
          </span>
        </StripItem>
      )}
      {derived && derived.stale.length > 0 && (
        <StripItem>
          <b className="font-semibold text-foreground">{formatNumber(derived.stale.length)}</b> stale{" "}
          {derived.stale.length === 1 ? "group" : "groups"} hidden from totals
        </StripItem>
      )}
      {schemasMissing && (
        <button
          type="button"
          onClick={() => navigate({ to: "/schemas" })}
          className="ml-auto text-sm font-medium text-data hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Schema registry not connected
        </button>
      )}
    </div>
  );
}

function staleExplanation(d: Derived): React.ReactNode {
  const total = d.stale.length;
  if (d.anonymousStaleCount === 0) {
    return "Their members have all left, so this lag will not shrink on its own. Review them and clear the ones you no longer need.";
  }
  const lead =
    d.anonymousStaleCount / total >= 0.9
      ? "Almost all are"
      : d.anonymousStaleCount / total >= 0.5
        ? "Most are"
        : `${formatNumber(d.anonymousStaleCount)} of them are`;
  return (
    <>
      {lead} anonymous {d.staleTopic && <Mono className="text-foreground">{d.staleTopic} </Mono>}listeners left behind by restarted app
      instances. Nobody will read them again, so this is not real pressure. It only inflates the topic ranking.
    </>
  );
}

export function StaleBacklogCard({ derived }: { derived: Derived }) {
  const navigate = useNavigate();
  const n = derived.stale.length;
  return (
    <section className="rounded-xl border border-dashed border-border p-6 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-3">
        <p className="text-sm text-foreground-secondary">Stale backlog, not counted above</p>
        <h2 className="text-xl font-semibold text-foreground tabular-nums">
          {formatNumber(n)} abandoned {n === 1 ? "group holds" : "groups hold"} {formatCompact(derived.staleLagSum)} unread offsets
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-foreground-secondary">{staleExplanation(derived)}</p>
        <Button variant="outline" onClick={() => navigate({ to: "/consumers", search: { tab: "stale" } })}>
          Review stale groups
        </Button>
      </div>
      <div className="min-w-0">
        <p className="text-sm text-foreground-secondary">Largest stale groups</p>
        <ul className="mt-2">
          {derived.stale.slice(0, MAX_STALE).map((g) => (
            <li key={g.groupId} className="flex items-baseline justify-between gap-3 border-b border-border py-2 last:border-b-0">
              <Mono className="min-w-0 truncate text-sm text-foreground">{g.groupId}</Mono>
              <Mono className="shrink-0 text-sm tabular-nums text-foreground-secondary">{formatNumber(g.totalLag)}</Mono>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
