import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatBytes, formatNumber } from "@/lib/utils";
import { useTopicSummary } from "./use-topic-summary";

const CARD = "min-w-0 rounded-xl border px-4 py-3.5";

function Arrow() {
  return <span aria-hidden className="hidden text-xl leading-none text-data lg:block">→</span>;
}

function ServiceCard({ label, names, verb, missing, onAdd }: {
  label: string;
  names: string[];
  verb: string;
  missing: string;
  onAdd: () => void;
}) {
  if (names.length === 0) {
    return (
      <div className={cn(CARD, "flex items-center justify-between gap-3 border-dashed border-border bg-transparent")}>
        <p className="text-sm text-muted-foreground">{missing}</p>
        <Button variant="outline" size="sm" onClick={onAdd} className="shrink-0">Annotate</Button>
      </div>
    );
  }
  return (
    <div className={cn(CARD, "border-border bg-card")}>
      <p className="text-xs text-muted-foreground">{label}, from your annotations</p>
      <ul className="mt-1.5 space-y-0.5">
        {names.map((n) => (
          <li key={n} title={n} className="truncate font-mono text-sm font-semibold text-foreground">{n}</li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-foreground-secondary">{verb}</p>
    </div>
  );
}

export function TopicFlowCards({ topicName, onEditAnnotations }: { topicName: string; onEditAnnotations: () => void }) {
  const { topic, retention, producers, consumers } = useTopicSummary(topicName);

  let stored: ReactNode = <Skeleton className="mt-1 h-4 w-40" />;
  if (topic) {
    const parts = [`${formatBytes(topic.size)} stored`];
    if (retention) parts.push(`${retention.adjective} retention`);
    stored = <p className="mt-1 text-xs tabular-nums text-foreground-secondary">{parts.join(", ")}</p>;
  }

  return (
    <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
      <ServiceCard
        label="Producer"
        names={producers}
        verb={producers.length > 1 ? "write to this topic" : "writes to this topic"}
        missing="No producer annotated"
        onAdd={onEditAnnotations}
      />
      <Arrow />
      <div className={cn(CARD, "border-data/40 bg-raised")}>
        <p className="text-xs text-muted-foreground">This topic</p>
        {topic ? (
          <p className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-foreground">
            {`${formatNumber(topic.partitions)} ${topic.partitions === 1 ? "partition" : "partitions"} × ${formatNumber(topic.replicas)} ${topic.replicas === 1 ? "replica" : "replicas"}`}
          </p>
        ) : (
          <Skeleton className="mt-1.5 h-4 w-48" />
        )}
        {stored}
      </div>
      <Arrow />
      <ServiceCard
        label="Consumer"
        names={consumers}
        verb={consumers.length > 1 ? "read from this topic" : "reads from this topic"}
        missing="No consumer annotated"
        onAdd={onEditAnnotations}
      />
    </div>
  );
}
