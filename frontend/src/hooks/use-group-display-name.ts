import { useCallback } from "react";
import { groupDisplayName, type GroupLike } from "@/lib/lag";
import { useSettingsStore } from "@/store/settings";

/** Returns `(group) => { title, subtitle }`, re-rendering when the naming setting changes. */
export function useGroupDisplayName() {
  const naming = useSettingsStore((s) => s.groupNaming);
  return useCallback(
    (g: Pick<GroupLike, "groupId" | "topics">) => groupDisplayName(g, naming),
    [naming],
  );
}
