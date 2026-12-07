import {
  DashboardStats,
  DashboardLagSection,
  BrokerTable,
  LargestTopics,
} from "@/components/dashboard/dashboard-widgets";
import { RefreshButton } from "@/components/shared/refresh-button";
import { PageHeader } from "@/components/shared/page-header";

export function DashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Overview"
        actions={<RefreshButton queryKeys={[["dashboard"], ["topics"], ["consumer-groups"]]} />}
      />
      <DashboardStats />
      <DashboardLagSection />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 items-start">
        <BrokerTable />
        <LargestTopics />
      </div>
    </div>
  );
}
