import { MetricCard } from "@/components/shared/metric-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatNumber } from "@/lib/utils";
import type { ConsumerGroupState } from "@/types/kafka";
import { STATE_VARIANT } from "./state-variant";

interface GroupDetailHeaderProps {
  state: ConsumerGroupState;
  coordinator: number;
  totalLag: number;
}

export function GroupDetailHeader({ state, coordinator, totalLag }: GroupDetailHeaderProps) {
  return (
    <div className="space-y-4">
      <StatusBadge status={STATE_VARIANT[state]} label={state} />
      <div className="grid grid-cols-2 gap-4 max-w-md">
        <MetricCard label="Coordinator" value={`Broker ${coordinator}`} />
        <MetricCard label="Total lag" value={formatNumber(totalLag)} />
      </div>
    </div>
  );
}
