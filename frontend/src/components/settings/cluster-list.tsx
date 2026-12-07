import { useState } from "react";
import { DotsThree, Lock } from "@phosphor-icons/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { EnvTag } from "@/components/shared/env-tag";
import { cn } from "@/lib/utils";
import { ClusterForm } from "./cluster-form";
import { GetClusters, DeleteClusterProfile, DuplicateCluster } from "@/lib/wails-client";
import { useSettingsStore } from "@/store/settings";
import { ENVIRONMENTS } from "@/types/config";

export function ClusterList() {
  const [editingClusterId, setEditingClusterId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);
  const queryClient = useQueryClient();
  const {
    activeClusterId,
    pooledClusterIds,
    connectionStatus,
    connectToCluster,
    disconnectCluster,
  } = useSettingsStore();

  /* Cluster profiles are global config — not scoped by active cluster */
  const { data: clusters = [] } = useQuery({
    queryKey: ["clusters"],
    queryFn: GetClusters,
    refetchInterval: false,
    staleTime: Infinity,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["clusters"] });

  const run = async (action: () => Promise<unknown>, failure: string) => {
    try {
      await action();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : failure);
    }
  };

  const handleDelete = (id: string) =>
    run(async () => {
      // Disconnect and evict from pool if active or warm
      if (id === activeClusterId || pooledClusterIds.includes(id)) {
        await disconnectCluster(id);
      }
      await DeleteClusterProfile(id);
      await invalidate();
    }, "Delete failed");

  const handleDuplicate = (id: string) =>
    run(async () => {
      await DuplicateCluster(id);
      await invalidate();
    }, "Duplicate failed");

  const handleConnect = (id: string, isConnected: boolean) =>
    run(() => (isConnected ? disconnectCluster(id) : connectToCluster(id)), "Connection failed");

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">Clusters</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Watermark works on one cluster at a time. The tag sets the colour band at the top of every screen.
          </p>
        </div>
        <Button onClick={() => setEditingClusterId("new")} className="shrink-0 gap-1.5">
          <Icon name="plus" className="size-3.5" />
          Add cluster
        </Button>
      </div>

      {clusters.length === 0 && !editingClusterId ? (
        <EmptyState
          icon="power"
          title="No clusters configured"
          description="Add a Kafka cluster to get started. Watermark keeps connected clusters warm for fast switching."
        />
      ) : (
        clusters.length > 0 && (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {clusters.map((cluster) => {
              const isActive = activeClusterId === cluster.id;
              const isConnected = isActive && connectionStatus === "connected";
              const isConnecting = isActive && connectionStatus === "connecting";
              const isWarm = !isConnected && pooledClusterIds.includes(cluster.id);
              const environment = ENVIRONMENTS.find((e) => e.value === cluster.environment)?.value ?? "";
              const isEditing = editingClusterId === cluster.id;

              return (
                <li key={cluster.id} className="flex items-center gap-4 px-5 py-3.5">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="truncate text-sm font-medium text-foreground">{cluster.name}</span>
                    <EnvTag environment={environment} />
                    {cluster.readOnly && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <Lock className="size-3" aria-hidden />
                        Read-only
                      </span>
                    )}
                  </div>

                  <span
                    title={isWarm ? "Connection kept warm in pool, closes after 15 minutes of inactivity" : undefined}
                    className={cn(
                      "flex w-32 shrink-0 items-center gap-1.5 text-sm",
                      isConnected ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {isConnected && <span className="size-1.5 rounded-full bg-data" aria-hidden />}
                    {isConnected ? "Connected" : isConnecting ? "Connecting" : isWarm ? "Warm, 15 min TTL" : "Not connected"}
                  </span>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-w-20"
                      onClick={() => handleConnect(cluster.id, isConnected)}
                      disabled={isConnecting}
                    >
                      {isConnected ? "Disconnect" : "Connect"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingClusterId(isEditing ? null : cluster.id)}
                      aria-expanded={isEditing}
                      aria-label={`${isEditing ? "Close editor for" : "Edit"} ${cluster.name}`}
                      className={cn("text-muted-foreground", isEditing && "text-foreground")}
                    >
                      Edit
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={`More actions for ${cluster.name}`} className="text-muted-foreground">
                          <DotsThree className="size-4" weight="bold" aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {isWarm && (
                          <DropdownMenuItem onSelect={() => void run(() => disconnectCluster(cluster.id), "Close failed")}>
                            Close warm connection
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onSelect={() => void handleDuplicate(cluster.id)}>Duplicate</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting({ id: cluster.id, name: cluster.name })}>
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      )}

      <p className="text-[13px] text-muted-foreground">
        Duplicate and Delete are in each row&apos;s menu, so a cluster cannot be removed by a stray click.
      </p>

      {/* key remounts the form when switching between clusters */}
      {editingClusterId && (
        <ClusterForm
          key={editingClusterId}
          clusterId={editingClusterId}
          clusterName={editingClusterId === "new" ? "" : (clusters.find((c) => c.id === editingClusterId)?.name ?? "")}
          onClose={() => { setEditingClusterId(null); void invalidate(); }}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the cluster profile and its saved credentials from Watermark. The Kafka cluster itself is not touched.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleting) void handleDelete(deleting.id);
                setDeleting(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
