import { useState, useCallback } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { TopicTabs } from "@/components/topics/topic-tabs";
import { TopicFlowCards } from "@/components/topics/topic-flow-cards";
import { ProduceMessageModal } from "@/components/topics/produce-message-modal";
import { TopicActionDropdown } from "@/components/topics/topic-action-dropdown";
import { DeleteRecordsDialog, type DeleteMode } from "@/components/topics/delete-records-dialog";
import { CopyableText } from "@/components/shared/copyable-text";
import { AnnotationEditorModal } from "@/components/annotations/annotation-editor-modal";
import { useReadOnly } from "@/hooks/use-read-only";

export function TopicDetailPage() {
  const { topicId } = useParams({ from: "/topics/$topicId" });
  const [produceOpen, setProduceOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState<DeleteMode | null>(null);
  const isReadOnly = useReadOnly();
  const queryClient = useQueryClient();

  const handleDeleteSuccess = useCallback(() => {
    setDeleteMode(null);
    queryClient.invalidateQueries({ queryKey: ["messages", topicId] });
    queryClient.invalidateQueries({ queryKey: ["topic-partitions", topicId] });
  }, [queryClient, topicId]);

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-foreground-secondary">
        <Link to="/topics" className="rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          Topics
        </Link>
        <span aria-hidden className="text-muted-foreground">/</span>
        <span aria-current="page" className="min-w-0 truncate">{topicId}</span>
      </nav>

      <div className="flex items-center justify-between gap-4">
        <h1 className="page-title min-w-0 text-2xl font-mono font-semibold text-foreground">
          <CopyableText value={topicId} alwaysShowCopy copyLabel="Copy topic name" />
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          {!isReadOnly && (
            <Button variant="outline" size="lg" onClick={() => setProduceOpen(true)} className="px-4">
              Produce message
            </Button>
          )}
          <TopicActionDropdown
            topicName={topicId}
            onEditTags={() => setEditorOpen(true)}
            onDeleteBeforeDate={
              isReadOnly
                ? undefined
                : () => setDeleteMode({ type: "beforeTimestamp", topicName: topicId, timestampMs: 0, timestampLabel: "" })
            }
            onPurgeTopic={isReadOnly ? undefined : () => setDeleteMode({ type: "purge", topicName: topicId })}
          />
        </div>
      </div>

      <TopicFlowCards topicName={topicId} onEditAnnotations={() => setEditorOpen(true)} />

      <TopicTabs topicName={topicId} />

      <ProduceMessageModal isOpen={produceOpen} onClose={() => setProduceOpen(false)} topicName={topicId} />

      <DeleteRecordsDialog mode={deleteMode} onClose={() => setDeleteMode(null)} onSuccess={handleDeleteSuccess} />

      <AnnotationEditorModal topicName={topicId} open={editorOpen} onClose={() => setEditorOpen(false)} />
    </div>
  );
}
