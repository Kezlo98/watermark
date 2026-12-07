import { useState, useEffect } from "react";
import { useAnnotations } from "@/hooks/use-annotations";
import { Button } from "@/components/ui/button";
import { FieldLabel } from "@/components/shared/field-label";
import { ServiceNameInput } from "./service-name-input";
import * as annotations from "../../../bindings/watermark-01/internal/annotations/models";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";

interface AnnotationEditorModalProps {
  topicName: string;
  open: boolean;
  onClose: () => void;
}

export function AnnotationEditorModal({
  topicName,
  open,
  onClose,
}: AnnotationEditorModalProps) {
  const {
    annotations: allAnnotations,
    serviceNames,
    setAnnotation,
    deleteAnnotation,
  } = useAnnotations();

  const existing = allAnnotations[topicName];

  const [producers, setProducers] = useState<string[]>([]);
  const [consumers, setConsumers] = useState<string[]>([]);
  const [pendingProducer, setPendingProducer] = useState("");
  const [pendingConsumer, setPendingConsumer] = useState("");
  const [notes, setNotes] = useState("");

  // Sync form state when modal opens for a topic
  useEffect(() => {
    if (open) {
      setProducers(existing?.producers ?? []);
      setConsumers(existing?.consumers ?? []);
      setPendingProducer("");
      setPendingConsumer("");
      setNotes(existing?.notes ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, topicName]);

  const mergePending = (list: string[], pending: string): string[] => {
    const extra = pending
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (extra.length === 0) return list;
    const merged = [...list];
    for (const item of extra) {
      if (!merged.includes(item)) merged.push(item);
    }
    return merged;
  };

  const handleSave = () => {
    const finalProducers = mergePending(producers, pendingProducer);
    const finalConsumers = mergePending(consumers, pendingConsumer);
    const ann = new annotations.TopicAnnotation({
      producers: finalProducers,
      consumers: finalConsumers,
      notes: notes.trim(),
      updatedAt: "",
    });
    setAnnotation.mutate(
      { topicName, annotation: ann },
      { onSuccess: onClose }
    );
  };

  const handleDelete = () => {
    deleteAnnotation.mutate(topicName, { onSuccess: onClose });
  };

  const hasAnnotation = existing && (
    (existing.producers?.length > 0) ||
    (existing.consumers?.length > 0) ||
    existing.notes
  );

  const isSaving = setAnnotation.isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Edit annotations:{" "}
            <span className="font-mono">{topicName}</span>
          </DialogTitle>
        </DialogHeader>

        <DialogBody className="space-y-5">
          {/* Producers */}
          <div>
            <FieldLabel>Producers</FieldLabel>
            <ServiceNameInput
              value={producers}
              onChange={setProducers}
              pendingInput={pendingProducer}
              onPendingInputChange={setPendingProducer}
              suggestions={serviceNames}
              placeholder="Producer name, press Enter"
            />
          </div>

          {/* Consumers */}
          <div>
            <FieldLabel>Consumers</FieldLabel>
            <ServiceNameInput
              value={consumers}
              onChange={setConsumers}
              pendingInput={pendingConsumer}
              onPendingInputChange={setPendingConsumer}
              suggestions={serviceNames}
              placeholder="Consumer name, press Enter"
            />
          </div>

          {/* Notes */}
          <div>
            <FieldLabel>Notes</FieldLabel>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional description"
              className="w-full px-3 py-2 bg-secondary border border-border rounded-lg text-sm text-foreground font-mono placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-ring/40 transition-colors duration-150"
            />
          </div>
        </DialogBody>

        <DialogFooter className="justify-between">
          <div>
            {hasAnnotation && (
              <Button
                variant="link"
                size="sm"
                onClick={handleDelete}
                disabled={isSaving}
                className="h-auto p-0 text-xs text-semantic-red hover:text-semantic-red/80"
              >
                Remove annotations
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Saving" : "Save"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
