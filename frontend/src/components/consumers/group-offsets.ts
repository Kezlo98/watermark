import { formatNumber } from "@/lib/utils";
import type { ConsumerGroupOffset } from "@/types/kafka";

export interface OffsetsSummary {
  totalLag: number;
  firstPartition: number;
  lastPartition: number;
  topicCount: number;
  /** Consumed share in 0..100; never reads 100 while lag remains. */
  consumedPct: number;
}

export function summarizeOffsets(offsets: readonly ConsumerGroupOffset[]): OffsetsSummary {
  let committed = 0;
  let end = 0;
  let totalLag = 0;
  let first = Infinity;
  let last = -Infinity;
  for (const o of offsets) {
    committed += Math.max(o.currentOffset, 0);
    end += o.endOffset;
    totalLag += o.lag;
    first = Math.min(first, o.partition);
    last = Math.max(last, o.partition);
  }
  const raw = end > 0 ? (committed / end) * 100 : 100;
  const rounded = Math.round(Math.min(raw, 100) * 10) / 10;
  // Rounding must not claim 100% with lag left or 0% with progress made.
  const consumedPct = totalLag > 0 ? Math.min(rounded, 99.9) : rounded;
  return {
    totalLag,
    firstPartition: offsets.length ? first : 0,
    lastPartition: offsets.length ? last : 0,
    topicCount: new Set(offsets.map((o) => o.topic)).size,
    consumedPct: committed > 0 ? Math.max(consumedPct, 0.1) : consumedPct,
  };
}

export function partitionPct(committed: number, end: number): number {
  if (end <= 0) return 100;
  const rounded = Math.round(Math.min((Math.max(committed, 0) / end) * 100, 100) * 10) / 10;
  if (committed >= end) return rounded;
  return Math.min(Math.max(rounded, committed > 0 ? 0.1 : 0), 99.9);
}

const compact = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : formatNumber(n));

/** One-line read on how lag is distributed; null when there is nothing worth saying. */
export function lagDistributionNote(parts: readonly ConsumerGroupOffset[]): string | null {
  if (parts.length < 2) return null;
  const total = parts.reduce((s, p) => s + p.lag, 0);
  if (total <= 0) return null;
  const lags = parts.map((p) => p.lag);
  const min = Math.min(...lags);
  const max = Math.max(...lags);
  if (min > 0 && max / min <= 1.5) {
    return `Lag is spread evenly, ${compact(min)} to ${compact(max)} per partition. Not a hot-partition problem.`;
  }
  const top = parts.reduce((a, b) => (b.lag > a.lag ? b : a));
  if (top.lag / total > 0.5) return `Lag is concentrated in partition ${top.partition}.`;
  return null;
}
