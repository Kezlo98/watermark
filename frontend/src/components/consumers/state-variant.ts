import type { ConsumerGroupState } from "@/types/kafka";

export const STATE_VARIANT = {
  Stable: "healthy",
  Rebalancing: "rebalancing",
  Dead: "dead",
  Empty: "empty",
  Unknown: "empty",
} as const satisfies Record<ConsumerGroupState, string>;
