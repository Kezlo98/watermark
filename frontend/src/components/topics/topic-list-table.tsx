import { type ColumnDef } from "@tanstack/react-table";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/shared/data-table";
import { CopyableText } from "@/components/shared/copyable-text";
import { formatBytes } from "@/lib/utils";
import type { Topic } from "@/types/kafka";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { GetTopics } from "@/lib/wails-client";
import { useAnnotations } from "@/hooks/use-annotations";
import { useAnnotationUIStore } from "@/store/annotations";
import { OwnershipBadges } from "@/components/annotations/ownership-badges";
import { AnnotationEditorModal } from "@/components/annotations/annotation-editor-modal";
import { BatchTagModal } from "@/components/annotations/batch-tag-modal";
import { Icon } from "@/components/ui/icon";
import { useReadOnly } from "@/hooks/use-read-only";

interface TopicListTableProps {
  onTopicClick: (topicName: string) => void;
  onCloneTopic: (topicName: string) => void;
  searchFilter: string;
  hideInternal: boolean;
}

export function TopicListTable({ onTopicClick, onCloneTopic, searchFilter, hideInternal }: TopicListTableProps) {
  const isReadOnly = useReadOnly();
  const { data: topics = [], isLoading } = useKafkaQuery(["topics"], GetTopics);
  const { annotations } = useAnnotations();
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

  const filteredData = topics.filter((topic) => {
    if (hideInternal && topic.isInternal) return false;
    if (searchFilter) {
      return topic.name.toLowerCase().includes(searchFilter.toLowerCase());
    }
    return true;
  });

  const allSelected =
    filteredData.length > 0 &&
    filteredData.every((t) => selectedTopicsForTag.includes(t.name));

  const toggleAll = () => {
    if (allSelected) {
      clearSelectedTopics();
    } else {
      setSelectedTopicsForTag(filteredData.map((t) => t.name));
    }
  };

  const columns: ColumnDef<Topic, unknown>[] = [
    {
      id: "select",
      header: () => (
        <Checkbox
          checked={allSelected}
          onCheckedChange={toggleAll}
          onClick={(e) => e.stopPropagation()}
          className="size-3.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={selectedTopicsForTag.includes(row.original.name)}
          onCheckedChange={() => toggleTopicForTag(row.original.name)}
          onClick={(e) => e.stopPropagation()}
          className="size-3.5"
        />
      ),
      enableSorting: false,
    },
    {
      accessorKey: "name",
      header: "Name",
      meta: { grow: true },
      cell: ({ row }) => {
        const ann = annotations[row.original.name];
        const producers = ann?.producers ?? [];
        const consumers = ann?.consumers ?? [];
        const notes = ann?.notes ?? "";
        const hasOwnership = producers.length > 0 || consumers.length > 0;
        const hasAnyAnnotation = hasOwnership || notes.length > 0;

        return (
          <div className="flex items-center gap-3 min-w-0">
            <CopyableText
              value={row.original.name}
              className="min-w-0"
              textClassName="text-foreground font-medium"
              copyLabel="Copy topic name"
            />
            {hasAnyAnnotation && (
              <div
                className="flex shrink-[100] items-center gap-2 min-w-0 text-xs text-muted-foreground cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  openEditor(row.original.name);
                }}
              >
                {hasOwnership && (
                  <OwnershipBadges
                    producers={producers}
                    consumers={consumers}
                    maxVisible={2}
                  />
                )}
                {notes && (
                  <span className="truncate font-mono">
                    {hasOwnership ? `— ${notes}` : notes}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    { accessorKey: "partitions", header: "Partitions", meta: { align: "right" } },
    { accessorKey: "replicas", header: "Replicas", meta: { align: "right" } },
    {
      accessorKey: "size",
      header: "Size",
      meta: { align: "right" },
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums">{formatBytes(row.original.size)}</span>
      ),
    },
    { accessorKey: "retention", header: "Retention" },
  ];

  return (
    <>
      {/* Batch action toolbar */}
      {selectedTopicsForTag.length > 0 && (
        <div className="flex items-center gap-3 px-4 py-2.5 mb-3 bg-secondary border border-border rounded-lg">
          <span className="text-xs font-mono tabular-nums text-foreground-secondary">
            {selectedTopicsForTag.length} selected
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

      <DataTable
        data={filteredData}
        columns={columns}
        isLoading={isLoading}
        onRowClick={(row) => onTopicClick(row.name)}
        globalFilter={searchFilter}
        getRowContextMenu={(topic) =>
          isReadOnly
            ? [{ label: "Edit tags", icon: "tag", onSelect: () => openEditor(topic.name) }]
            : [
                { label: "Clone topic", icon: "copy", onSelect: () => onCloneTopic(topic.name) },
                { label: "Edit tags", icon: "tag", onSelect: () => openEditor(topic.name) },
              ]
        }
      />

      {/* Editor modal */}
      {editingTopic && (
        <AnnotationEditorModal
          topicName={editingTopic}
          open={!!editingTopic}
          onClose={closeEditor}
        />
      )}

      {/* Batch tag modal */}
      <BatchTagModal
        topicNames={selectedTopicsForTag}
        open={isBatchModalOpen}
        onClose={closeBatchModal}
      />
    </>
  );
}
