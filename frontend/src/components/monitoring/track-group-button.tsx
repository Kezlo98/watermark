import { useMemo, useState } from "react";
import { Command as CommandPrimitive } from "cmdk";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandItem, CommandList } from "@/components/ui/command";
import { Icon } from "@/components/ui/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useGroupDisplayName } from "@/hooks/use-group-display-name";
import { RestartMonitoring, SaveAlertConfig } from "@/lib/wails-client";
import { globMatch } from "@/lib/glob-match";
import { useLagAlertsStore } from "@/store/lag-alerts";
import { useSettingsStore } from "@/store/settings";
import type { ConsumerGroup } from "@/types/kafka";

/** Adds a group to the cluster's tracked list so the recorder starts capturing its lag. */
export function TrackGroupButton({ groups }: { groups: ConsumerGroup[] }) {
  const clusterId = useSettingsStore((s) => s.activeClusterId);
  const { alertConfig, loadConfig } = useLagAlertsStore();
  const displayName = useGroupDisplayName();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const candidates = useMemo(() => {
    const tracked = alertConfig?.trackedGroups ?? [];
    return groups
      .filter((g) => !tracked.some((p) => globMatch(g.groupId, p)))
      .sort((a, b) => b.totalLag - a.totalLag);
  }, [groups, alertConfig]);

  const track = async (groupId: string) => {
    if (!alertConfig || !clusterId) return;
    if ((alertConfig.excludedGroups ?? []).some((p) => globMatch(groupId, p))) {
      toast.warning(`"${groupId}" matches an exclude pattern. Remove the exclusion in monitoring configuration first`);
      return;
    }
    setSaving(true);
    try {
      await SaveAlertConfig(clusterId, { ...alertConfig, trackedGroups: [...(alertConfig.trackedGroups ?? []), groupId] });
      await loadConfig(clusterId);
      await RestartMonitoring(clusterId);
      toast.info(`"${groupId}" added to tracking list`, { duration: 3000 });
      setOpen(false);
    } catch {
      toast.error(`Failed to track "${groupId}"`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="lg" disabled={!alertConfig || saving}>
          <Icon name="plus" className="size-4" aria-hidden />
          Track a group
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] border border-border bg-popover p-0">
        <Command className="bg-transparent text-foreground">
          <div className="flex items-center border-b border-border px-3">
            <Icon name="search" className="mr-2 size-4 shrink-0" tone="muted" />
            <CommandPrimitive.Input
              placeholder="Search groups"
              className="flex h-10 flex-1 border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-0"
            />
          </div>
          <CommandList>
            <CommandEmpty className="py-6 text-center text-xs text-muted-foreground">No untracked groups found</CommandEmpty>
            {candidates.map((g) => (
              <CommandItem
                key={g.groupId}
                value={`${g.groupId} ${displayName(g).title}`}
                onSelect={() => void track(g.groupId)}
                className="cursor-pointer text-sm data-[selected=true]:bg-accent data-[selected=true]:text-foreground"
              >
                <span className="truncate">{displayName(g).title}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
