import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";
import type { Retention } from "./use-topic-summary";

interface MessagesEmptyStateProps {
  partitions: number;
  producers: string[];
  retention: Retention | null;
  onLiveTail: () => void;
  /** Omitted in read-only mode. */
  onProduce?: () => void;
}

/** Shown only when every partition reports 0 B, so the reasons below are the real candidates. */
export function MessagesEmptyState({ partitions, producers, retention, onLiveTail, onProduce }: MessagesEmptyStateProps) {
  const held =
    partitions === 1 ? "The partition holds 0 B."
    : partitions === 2 ? "Both partitions hold 0 B."
    : `All ${formatNumber(partitions)} partitions hold 0 B.`;

  const window = retention?.window ?? null;
  const when = window ? `in the last ${window}` : "recently";
  const aged = window !== null; // infinite or unknown retention cannot age data out
  const names = producers.length > 0 ? <span className="font-mono text-foreground">{producers.join(", ")}</span> : null;
  const wrote = producers.length === 1 ? "it wrote" : "they wrote";

  const silent = names ? <>{names} {producers.length > 1 ? "have" : "has"} not written here {when}</> : <>nothing has been written here {when}</>;
  const gone = names ? <>everything {wrote} has aged out of retention</> : <>everything written has aged out of retention</>;

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border px-6 py-14 text-center">
      <svg aria-hidden viewBox="0 0 24 24" className="size-7 text-data" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M12 3.5c3.2 4 5.5 6.9 5.5 9.9a5.5 5.5 0 0 1-11 0c0-3 2.3-5.9 5.5-9.9Z" />
        <path d="M6.7 13.5h10.6" strokeLinecap="round" />
      </svg>
      <div className="max-w-xl space-y-1.5">
        <p className="text-base font-semibold text-foreground">Nothing stored in this topic right now</p>
        <p className="text-sm leading-relaxed text-foreground-secondary">
          {held}{" "}
          {aged ? <>Either {silent}, or {gone}.</> : <>{names ? <>{names} {producers.length > 1 ? "have" : "has"} not written here {when}.</> : <>Nothing has been written here {when}.</>}</>}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="lg" onClick={onLiveTail}>Start live tail</Button>
        {onProduce && <Button variant="ghost" size="lg" onClick={onProduce} className="text-foreground-secondary">Produce a test message</Button>}
      </div>
    </div>
  );
}
