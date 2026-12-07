import { useState } from "react";
import { useAnnotations } from "@/hooks/use-annotations";
import { Button } from "@/components/ui/button";
import { SectionTitle } from "@/components/shared/section-title";
import { FieldLabel } from "@/components/shared/field-label";
import { ServiceNameInput } from "./service-name-input";
import { useAnnotationUIStore } from "@/store/annotations";
import * as annotations from "../../../bindings/watermark-01/internal/annotations/models";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";

interface BatchTagModalProps {
  topicNames: string[];
  open: boolean;
  onClose: () => void;
}

export function BatchTagModal({ topicNames, open, onClose }: BatchTagModalProps) {
  const { serviceNames, batchSetAnnotation } = useAnnotations();
  const clearSelectedTopics = useAnnotationUIStore((s) => s.clearSelectedTopics);

  const [producers, setProducers] = useState<string[]>([]);
  const [consumers, setConsumers] = useState<string[]>([]);
  const [pendingProducer, setPendingProducer] = useState("");
  const [pendingConsumer, setPendingConsumer] = useState("");
  const [mode, setMode] = useState<"merge" | "replace">("merge");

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

  const handleApply = () => {
    const finalProducers = mergePending(producers, pendingProducer);
    const finalConsumers = mergePending(consumers, pendingConsumer);
    const ann = new annotations.TopicAnnotation({
      producers: finalProducers,
      consumers: finalConsumers,
      notes: "",
      updatedAt: "",
    });
    batchSetAnnotation.mutate(
      { topicNames, annotation: ann },
      {
        onSuccess: () => {
          clearSelectedTopics();
          setProducers([]);
          setConsumers([]);
          setPendingProducer("");
          setPendingConsumer("");
          onClose();
        },
      }
    );
  };

  const isSaving = batchSetAnnotation.isPending;
  const hasAnyTag =
    producers.length > 0 ||
    consumers.length > 0 ||
    pendingProducer.trim().length > 0 ||
    pendingConsumer.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Tag {topicNames.length} topic{topicNames.length > 1 ? "s" : ""}
          </DialogTitle>
        </DialogHeader>

        <DialogBody className="space-y-5">
          {/* Selected topics preview */}
          <div className="space-y-1">
            <SectionTitle as="span">Selected</SectionTitle>
            <p className="text-xs text-muted-foreground font-mono truncate">
              {topicNames.slice(0, 5).join(", ")}
              {topicNames.length > 5 && ` +${topicNames.length - 5} more`}
            </p>
          </div>

          {/* Mode selector */}
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
              <input
                type="radio"
                name="batch-mode"
                checked={mode === "merge"}
                onChange={() => setMode("merge")}
                className="accent-primary"
              />
              Merge (keep existing)
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
              <input
                type="radio"
                name="batch-mode"
                checked={mode === "replace"}
                onChange={() => setMode("replace")}
                className="accent-primary"
              />
              Replace (overwrite)
            </label>
          </div>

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
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleApply} disabled={isSaving || !hasAnyTag}>
            {isSaving ? "Applying" : "Apply"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
