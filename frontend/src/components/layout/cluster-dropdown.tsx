import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/settings";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GetClusters, SetKeepAliveCluster } from "@/lib/wails-client";
import { Icon } from "@/components/ui/icon";
import { useActiveCluster } from "@/hooks/use-active-cluster";
import { EnvTag } from "@/components/shared/env-tag";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const COLOR_DOTS: Record<string, string> = {
  red: "bg-semantic-red",
  orange: "bg-semantic-orange",
  green: "bg-status-healthy",
  purple: "bg-semantic-purple",
};

export function ClusterDropdown() {
  const {
    activeClusterId,
    pooledClusterIds,
    refreshPooledClusters,
    connectionStatus,
    connectionError,
    connectToCluster,
    disconnectCluster,
    openSettings,
  } = useSettingsStore();

  /* Cluster profiles are global config — not scoped by active cluster */
  const { data: clusters = [] } = useQuery({
    queryKey: ["clusters"],
    queryFn: GetClusters,
    refetchInterval: false,
    staleTime: Infinity,
  });

  const queryClient = useQueryClient();
  const pinnedId = clusters.find((c) => c.keepAlive)?.id ?? "";

  const handleTogglePin = async (id: string) => {
    try {
      await SetKeepAliveCluster(id === pinnedId ? "" : id);
      await queryClient.invalidateQueries({ queryKey: ["clusters"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update main cluster");
    }
  };

  const activeCluster = useActiveCluster();

  const handleSelectCluster = async (id: string) => {
    if (id === activeClusterId && connectionStatus === "connected") return;
    try {
      await connectToCluster(id);
    } catch {
      // error is stored in zustand state, will show in UI
    }
  };

  const handleDisconnect = async () => {
    await disconnectCluster();
  };

  const statusDot = () => {
    switch (connectionStatus) {
      case "connected":
        return "bg-status-healthy";
      case "connecting":
        return "bg-primary animate-pulse";
      case "error":
        return "bg-semantic-red";
      default:
        return "bg-muted-foreground";
    }
  };

  const statusLabel = () => {
    if (!activeCluster) return "No cluster";
    switch (connectionStatus) {
      case "connected":
        return activeCluster.name;
      case "connecting":
        return "Connecting";
      case "error":
        return "Connection failed";
      default:
        return activeCluster.name;
    }
  };

  return (
    <DropdownMenu onOpenChange={(open) => { if (open) refreshPooledClusters(); }}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "gap-2.5 px-3 h-10",
            connectionStatus === "error" && "border-semantic-red/40"
          )}
        >
          {connectionStatus === "connecting" ? (
            <Icon name="loader" tone="brand" className="size-4 animate-spin" />
          ) : (
            <span className={cn("size-2 rounded-full", statusDot())} />
          )}
          <EnvTag environment={activeCluster?.environment} />
          <span className="text-sm max-w-[160px] truncate text-foreground">
            {statusLabel()}
          </span>
          <Icon name="chevron-down" tone="muted" className="size-4" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent className="w-72" align="start" sideOffset={8}>
        <DropdownMenuLabel>Clusters</DropdownMenuLabel>

        {/* Cluster list */}
        {clusters.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-xs text-muted-foreground mb-2">No clusters configured</p>
            <Button
              variant="link"
              size="sm"
              onClick={openSettings}
              className="h-auto p-0 text-xs"
            >
              Add a cluster
            </Button>
          </div>
        ) : (
          clusters.map((cluster) => {
            const isActive = cluster.id === activeClusterId;
            const isThisConnected = isActive && connectionStatus === "connected";
            const isPinned = cluster.id === pinnedId;
            const isWarm = !isThisConnected && pooledClusterIds.includes(cluster.id);

            return (
              <DropdownMenuItem
                key={cluster.id}
                onSelect={() => handleSelectCluster(cluster.id)}
                className={cn(
                  "group/cluster-row flex items-center gap-3 px-3 py-2.5 cursor-pointer",
                  isThisConnected && "bg-secondary"
                )}
              >
                <span
                  className={cn(
                    "size-2 rounded-full shrink-0",
                    isThisConnected
                      ? "bg-status-healthy"
                      : (COLOR_DOTS[cluster.color] ?? "bg-muted-foreground")
                  )}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate text-foreground">{cluster.name}</p>
                  <p className="text-xs text-muted-foreground font-mono truncate">
                    {cluster.bootstrapServers}
                  </p>
                </div>
                {isThisConnected && (
                  <span className="text-xs text-status-healthy-foreground dark:text-status-healthy shrink-0">
                    Live
                  </span>
                )}
                {isWarm && (
                  <span
                    title={isPinned ? "Main cluster: kept connected, never auto-closes" : "Warm connection cached in pool (auto-closes after 15m idle)"}
                    className="text-xs text-status-rebalancing-foreground dark:text-status-rebalancing shrink-0"
                  >
                    Warm
                  </span>
                )}
                <button
                  type="button"
                  aria-label={isPinned ? `Unpin ${cluster.name} as main cluster` : `Pin ${cluster.name} as main cluster`}
                  aria-pressed={isPinned}
                  title={isPinned ? "Main cluster: never auto-disconnects (click to unpin)" : "Set as main cluster (never auto-disconnects)"}
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") e.stopPropagation();
                  }}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    void handleTogglePin(cluster.id);
                  }}
                  className={cn(
                    "shrink-0 rounded p-1 hover:bg-secondary focus-visible:opacity-100",
                    isPinned ? "opacity-100" : "opacity-0 group-hover/cluster-row:opacity-60 hover:!opacity-100"
                  )}
                >
                  <Icon name="pin" tone={isPinned ? "brand" : "muted"} weight={isPinned ? "fill" : "regular"} className="size-4" />
                </button>
              </DropdownMenuItem>
            );
          })
        )}

        {/* Connection error */}
        {connectionStatus === "error" && connectionError && (
          <div className="mx-1 mb-1 px-3 py-2 rounded-lg bg-semantic-red/10 text-semantic-red text-xs font-mono">
            {connectionError}
          </div>
        )}

        <DropdownMenuSeparator />

        {/* Footer actions */}
        <div className="flex gap-1">
          {connectionStatus === "connected" && (
            <DropdownMenuItem
              onSelect={handleDisconnect}
              className="flex-1 justify-center text-semantic-red focus:text-semantic-red"
            >
              <Icon name="power" tone="danger" className="size-4" />
              Disconnect
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={openSettings}
            className="flex-1 justify-center"
          >
            <Icon name="settings" className="size-4" />
            Manage
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={openSettings}
            className="justify-center text-primary focus:text-primary"
          >
            <Icon name="plus" tone="brand" className="size-4" />
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
