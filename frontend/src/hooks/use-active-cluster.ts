import { useQuery } from "@tanstack/react-query";
import { GetClusters } from "@/lib/wails-client";
import { useSettingsStore } from "@/store/settings";
import { ENVIRONMENTS, type Environment } from "@/types/config";

/** Active cluster profile (shares the ["clusters"] query), or undefined when none is selected. */
export function useActiveCluster() {
  const activeClusterId = useSettingsStore((s) => s.activeClusterId);
  const { data: clusters = [] } = useQuery({
    queryKey: ["clusters"],
    queryFn: GetClusters,
    refetchInterval: false,
    staleTime: Infinity,
  });
  const cluster = activeClusterId ? clusters.find((c) => c.id === activeClusterId) : undefined;
  if (!cluster) return undefined;
  // Binding types environment as a free string; narrow it so unknown values read as untagged.
  const environment: Environment | "" = ENVIRONMENTS.find((e) => e.value === cluster.environment)?.value ?? "";
  return { ...cluster, environment };
}
