import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { CopyableText } from "@/components/shared/copyable-text";
import { EmptyState } from "@/components/shared/empty-state";
import { RowContextMenu, type RowContextMenuItem } from "@/components/shared/row-context-menu";
import { AnnotationEditorModal } from "@/components/annotations/annotation-editor-modal";
import { BatchTagModal } from "@/components/annotations/batch-tag-modal";
import { OwnershipBadges } from "@/components/annotations/ownership-badges";
import { useReadOnly } from "@/hooks/use-read-only";
import { useAnnotationUIStore } from "@/store/annotations";
import { cn, formatBytes, formatNumber } from "@/lib/utils";
import type { TopicAnnotation } from "@/types/annotations";
import type { Topic } from "@/types/kafka";

export const PAGE_SIZE = 50;

interface TopicListTableProps {
  /** Topics after filtering; this component slices the current page. */
  rows: Topic[];
  annotations: Record<string, TopicAnnotation>;
  page: number;
  onPageChange: (page: number) => void;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  /** true when filters (not an empty cluster) are why `rows` is empty. */
  filtered: boolean;
  onClearFilters: () => void;
  onTopicClick: (topicName: string) => void;
  onCloneTopic: (topicName: string) => void;
}

const TH = "px-5 py-3 text-left text-xs font-medium text-muted-foreground";

export function TopicListTable({
  rows,
  annotations,
  page,
  onPageChange,
  loading,
  error,
  onRetry,
  filtered,
  onClearFilters,
  onTopicClick,
  onCloneTopic,
}: TopicListTableProps) {
  const isReadOnly = useReadOnly();
  const {
    selectedTopicsForTag,
    toggleTopicForTag,
    setSelectedTopicsForTag,
    clearSelectedTopics,
    editingTopic,
    openEditor,
    closeEditor,
    isBatchModalOpen,
    openBatchModal,
    closeBatchModal,
  } = useAnnotationUIStore();

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * PAGE_SIZE;
  const visible = rows.slice(start, start + PAGE_SIZE);

  const allSelected = rows.length > 0 && rows.every((t) => selectedTopicsForTag.includes(t.name));
  const toggleAll = () => (allSelected ? clearSelectedTopics() : setSelectedTopicsForTag(rows.map((t) => t.name)));

  const menuFor = (name: string): RowContextMenuItem[] => [
    ...(isReadOnly ? [] : [{ label: "Clone topic", icon: "copy" as const, onSelect: () => onCloneTopic(name) }]),
    { label: "Edit tags", icon: "tag", onSelect: () => openEditor(name) },
  ];

  return (
    <>
      {selectedTopicsForTag.length > 0 && (
        <div className="mb-3 flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-2.5">
          <span className="font-mono text-xs tabular-nums text-foreground-secondary">
            {formatNumber(selectedTopicsForTag.length)} selected
          </span>
          <Button onClick={openBatchModal} size="sm" className="gap-1.5 text-xs">
            <Icon name="tag" className="size-3" />
            Tag selected
          </Button>
          <Button onClick={clearSelectedTopics} variant="ghost" size="sm" className="text-xs text-muted-foreground">
            Clear
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <table className="w-full table-fixed">
          <caption className="sr-only">Topics</caption>
          <thead>
            <tr>
              <th scope="col" className="w-12 pl-5">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={toggleAll}
                  disabled={loading || rows.length === 0}
                  aria-label="Select all topics"
                  className="size-3.5"
                />
              </th>
              <th scope="col" className={TH}>Topic and data flow</th>
              <th scope="col" className={cn(TH, "w-44")}>Partitions × replicas</th>
              <th scope="col" className={cn(TH, "w-32 text-right")}>Size</th>
              <th scope="col" className={cn(TH, "w-40")}>Notes</th>
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 8 }, (_, i) => (
                  <tr key={i} className="border-t border-border">
                    <td />
                    <td className="px-5 py-3.5"><Skeleton className="h-4 w-64" /><Skeleton className="mt-2 h-3 w-44" /></td>
                    <td className="px-5"><Skeleton className="h-4 w-12" /></td>
                    <td className="px-5"><Skeleton className="ml-auto h-4 w-14" /></td>
                    <td className="px-5"><Skeleton className="h-4 w-20" /></td>
                  </tr>
                ))
              : !error &&
                visible.map((t) => {
                  const ann = annotations[t.name];
                  const notes = ann?.notes ?? "";
                  return (
                    <RowContextMenu key={t.name} items={menuFor(t.name)}>
                      <tr
                        onClick={() => onTopicClick(t.name)}
                        className="cursor-pointer border-t border-border transition-colors hover:bg-raised/60 focus-within:bg-raised/60"
                      >
                        <td className="pl-5" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={selectedTopicsForTag.includes(t.name)}
                            onCheckedChange={() => toggleTopicForTag(t.name)}
                            aria-label={`Select ${t.name}`}
                            className="size-3.5"
                          />
                        </td>
                        <td className="px-5 py-3">
                          <CopyableText value={t.name} copyLabel="Copy topic name" textClassName="text-sm font-semibold text-foreground">
                            <Link
                              to="/topics/$topicId"
                              params={{ topicId: t.name }}
                              onClick={(e) => e.stopPropagation()}
                              className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {t.name}
                            </Link>
                          </CopyableText>
                          <div className="mt-0.5 flex min-w-0 items-center gap-2">
                            <OwnershipBadges
                              producers={ann?.producers ?? []}
                              consumers={ann?.consumers ?? []}
                              maxVisible={1}
                              onEdit={() => openEditor(t.name)}
                            />
                            {notes && <span className="truncate font-mono text-xs text-muted-foreground" title={notes}>{notes}</span>}
                          </div>
                        </td>
                        <td className="px-5 font-mono text-sm tabular-nums text-foreground-secondary">
                          {`${formatNumber(t.partitions)} × ${formatNumber(t.replicas)}`}
                        </td>
                        <td
                          className={cn(
                            "whitespace-nowrap px-5 text-right font-mono text-sm tabular-nums",
                            t.size > 0 ? "text-foreground" : "text-muted-foreground",
                          )}
                        >
                          {formatBytes(t.size)}
                        </td>
                        <td className="px-5">
                          {t.replicas === 1 && (
                            <span className="inline-flex rounded-sm bg-lag/15 px-2 py-0.5 text-xs font-medium text-lag">
                              No redundancy
                            </span>
                          )}
                        </td>
                      </tr>
                    </RowContextMenu>
                  );
                })}
          </tbody>
        </table>

        {error && !loading && (
          <EmptyState
            icon="alert-triangle"
            title="Could not load topics"
            description="The cluster did not return its topic list."
            action={<Button variant="outline" onClick={onRetry}>Retry</Button>}
          />
        )}

        {!loading && !error && rows.length === 0 && (
          <EmptyState
            icon="layers"
            title={filtered ? "No topics match" : "No topics in this cluster"}
            description={filtered ? "Try a different search, or clear the filters." : undefined}
            action={filtered ? <Button variant="outline" onClick={onClearFilters}>Clear filters</Button> : undefined}
          />
        )}

        {!loading && !error && rows.length > 0 && (
          <div className="flex items-center justify-between border-t border-border px-5 py-3">
            <p className="text-sm tabular-nums text-foreground-secondary" aria-live="polite">
              {`${formatNumber(start + 1)} to ${formatNumber(start + visible.length)} of ${formatNumber(rows.length)}`}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" disabled={current <= 1} onClick={() => onPageChange(current - 1)}>Previous</Button>
              <Button variant="outline" disabled={current >= pageCount} onClick={() => onPageChange(current + 1)}>Next</Button>
            </div>
          </div>
        )}
      </div>

      {editingTopic && <AnnotationEditorModal topicName={editingTopic} open onClose={closeEditor} />}
      <BatchTagModal topicNames={selectedTopicsForTag} open={isBatchModalOpen} onClose={closeBatchModal} />
    </>
  );
}
