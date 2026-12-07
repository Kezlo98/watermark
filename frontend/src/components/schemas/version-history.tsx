import type { SchemaVersion } from "@/types/kafka";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { GetSchemaVersions } from "@/lib/wails-client";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { SectionTitle } from "@/components/shared/section-title";
import { EmptyState } from "@/components/shared/empty-state";
import { useDensity } from "@/hooks/use-density";
import { cn } from "@/lib/utils";

interface VersionHistoryProps {
  subjectName: string;
}

export function VersionHistory({ subjectName }: VersionHistoryProps) {
  const { data: versions = [] } = useKafkaQuery(
    ["schema-versions", subjectName],
    () => GetSchemaVersions(subjectName),
    { refetchInterval: 30_000 },
  );
  const { rowHeight, cellPadding } = useDensity();

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <SectionTitle as="h4">Version history</SectionTitle>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <Button variant="outline" size="sm" disabled className="text-xs">
                Compare versions
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            Coming soon
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {versions.length === 0 ? (
          <EmptyState
            compact
            icon="file-code"
            title="No versions found"
            description="This subject has no registered schema versions yet."
          />
        ) : (
        <table className="w-full">
          <thead>
            <tr>
              <th className={cn("px-4 text-right text-xs font-medium text-muted-foreground tabular-nums", cellPadding)}>Version</th>
              <th className={cn("px-4 text-right text-xs font-medium text-muted-foreground tabular-nums", cellPadding)}>Schema id</th>
              <th className={cn("px-4 text-left text-xs font-medium text-muted-foreground", cellPadding)}>Type</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {versions.map((v) => (
              <tr key={v.version} style={{ height: rowHeight }} className="hover:bg-raised/60 transition-colors">
                <td className={cn("px-4 text-sm font-mono text-foreground text-right tabular-nums", cellPadding)}>v{v.version}</td>
                <td className={cn("px-4 text-sm font-mono text-muted-foreground text-right tabular-nums", cellPadding)}>{v.id}</td>
                <td className={cn("px-4 text-sm font-mono text-muted-foreground", cellPadding)}>{v.type.toLowerCase()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </div>
    </div>
  );
}
