import { useAnnotations } from "@/hooks/use-annotations";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { GetTopics } from "@/lib/wails-client";

export interface Retention {
  /** "7 day" in "7 day retention". */
  adjective: string;
  /** "7 days" in "in the last 7 days"; null when retention is infinite. */
  window: string | null;
}

/** Parses the backend's "7d" / "12h" / "infinite"; null when empty or unrecognised. */
export function parseRetention(raw: string | undefined): Retention | null {
  if (raw === "infinite") return { adjective: "infinite", window: null };
  const m = /^(\d+)([dh])$/.exec(raw ?? "");
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] === "d" ? "day" : "hour";
  return { adjective: `${n} ${unit}`, window: `${n} ${unit}${n === 1 ? "" : "s"}` };
}

/** Topic facts shared by the detail header and the messages empty state. */
export function useTopicSummary(topicName: string) {
  // Same key as the list page and sidebar count, so this is a cache hit, not a new request.
  const { data: topics } = useKafkaQuery(["topics"], GetTopics, { refetchInterval: false });
  const { annotations } = useAnnotations();
  const ann = annotations[topicName];
  const topic = topics?.find((t) => t.name === topicName);
  return {
    topic,
    retention: parseRetention(topic?.retention),
    producers: ann?.producers ?? [],
    consumers: ann?.consumers ?? [],
  };
}
