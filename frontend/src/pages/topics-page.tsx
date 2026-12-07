import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { TopicListTable } from "@/components/topics/topic-list-table";
import { CreateTopicModal } from "@/components/topics/create-topic-modal";
import { useAnnotations } from "@/hooks/use-annotations";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { useReadOnly } from "@/hooks/use-read-only";
import { GetTopic, GetTopicConfigs, GetTopics } from "@/lib/wails-client";
import { cn, formatBytes, formatNumber } from "@/lib/utils";

type Mode = "all" | "data" | "single";

const MODES: { id: Mode; label: string }[] = [
  { id: "all", label: "All" },
  { id: "data", label: "Has data" },
  { id: "single", label: "Single replica" },
];

export function TopicsPage() {
  const navigate = useNavigate();
  const isReadOnly = useReadOnly();
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<Mode>("all");
  // Internal topics (__consumer_offsets, …) stay hidden: most users look for their own topics.
  const [showInternal, setShowInternal] = useState(false);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [cloneSource, setCloneSource] = useState<{
    name: string;
    partitions: number;
    replicationFactor: number;
    configs: Record<string, string>;
  } | null>(null);

  // The global refresh in the header drives updates; no timer of our own.
  const { data: topics, isLoading, isError, refetch } = useKafkaQuery(["topics"], GetTopics, {
    refetchInterval: false,
  });
  // One bulk annotations load, mapped by topic name; rows never fetch their own.
  const { annotations } = useAnnotations();

  const visible = useMemo(
    () => (topics ?? []).filter((t) => showInternal || !t.isInternal),
    [topics, showInternal],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visible.filter((t) => {
      if (mode === "data" && t.size <= 0) return false;
      if (mode === "single" && t.replicas !== 1) return false;
      if (!q) return true;
      if (t.name.toLowerCase().includes(q)) return true;
      const a = annotations[t.name];
      return [...(a?.producers ?? []), ...(a?.consumers ?? [])].some((n) => n.toLowerCase().includes(q));
    });
  }, [visible, mode, search, annotations]);

  const totalSize = useMemo(() => visible.reduce((sum, t) => sum + t.size, 0), [visible]);
  const filtered = search.trim() !== "" || mode !== "all";

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  const handleCloneTopic = async (topicName: string) => {
    try {
      const [topic, configs] = await Promise.all([GetTopic(topicName), GetTopicConfigs(topicName)]);
      const overridden: Record<string, string> = {};
      for (const c of configs) if (c.isOverridden) overridden[c.name] = c.value;
      setCloneSource({
        name: topicName,
        partitions: topic.partitions,
        replicationFactor: topic.replicas,
        configs: overridden,
      });
    } catch (err) {
      toast.error(`Failed to clone topic: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  };

  const handleCloseCreateModal = () => {
    setCreateOpen(false);
    setCloneSource(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Topics"
        description={
          topics ? (
            <span className="tabular-nums">
              {`${formatNumber(visible.length)} ${visible.length === 1 ? "topic" : "topics"}, ${formatBytes(totalSize)} on disk.`}
            </span>
          ) : (
            <Skeleton className="h-4 w-48" />
          )
        }
        actions={
          !isReadOnly ? (
            <Button onClick={() => setCreateOpen(true)} size="lg" className="gap-1.5 px-4">
              <Icon name="plus" className="size-3.5" />
              Create topic
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          value={search}
          onChange={resetPage(setSearch)}
          placeholder="Filter by name, producer or consumer"
          className="w-full max-w-md flex-1"
        />
        <div role="radiogroup" aria-label="Topic filter" className="inline-flex rounded-lg border border-border bg-card p-1">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => resetPage(setMode)(m.id)}
              className={cn(
                "rounded-md px-3 py-1 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                mode === m.id ? "bg-raised text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground-secondary">
          <Checkbox
            checked={showInternal}
            onCheckedChange={(v) => resetPage(setShowInternal)(!!v)}
            className="size-4"
          />
          Show internal topics
        </label>
      </div>

      <TopicListTable
        rows={rows}
        annotations={annotations}
        page={page}
        onPageChange={setPage}
        loading={isLoading}
        error={isError}
        onRetry={() => void refetch()}
        filtered={filtered}
        onClearFilters={() => {
          setSearch("");
          setMode("all");
          setPage(1);
        }}
        onTopicClick={(name) => navigate({ to: "/topics/$topicId", params: { topicId: name } })}
        onCloneTopic={handleCloneTopic}
      />

      <CreateTopicModal
        key={cloneSource ? `clone-${cloneSource.name}` : "create"}
        isOpen={createOpen || !!cloneSource}
        onClose={handleCloseCreateModal}
        cloneFrom={cloneSource ?? undefined}
      />
    </div>
  );
}
