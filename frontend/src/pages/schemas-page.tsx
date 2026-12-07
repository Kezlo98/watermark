import { useState } from "react";
import { SubjectList } from "@/components/schemas/subject-list";
import { SchemaViewer } from "@/components/schemas/schema-viewer";
import { VersionHistory } from "@/components/schemas/version-history";
import { SchemaRegistrySetup } from "@/components/schemas/schema-registry-setup";
import { RefreshButton } from "@/components/shared/refresh-button";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { useActiveCluster } from "@/hooks/use-active-cluster";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { GetSubjects } from "@/lib/wails-client";

export function SchemasPage() {
  const cluster = useActiveCluster();
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const hasRegistry = !!cluster?.schemaRegistryUrl;
  const { data: subjects = [], isLoading } = useKafkaQuery(
    ["schema-subjects"],
    GetSubjects,
    { refetchInterval: 30_000, enabled: hasRegistry },
  );

  // Page title matches the sidebar label, not the backend service name.
  if (!cluster || !hasRegistry) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Schemas"
          description={
            cluster
              ? `${cluster.name} has no schema registry connected, so there are no subjects to show yet.`
              : "Connect to a cluster to see its schema subjects."
          }
        />
        {cluster && <SchemaRegistrySetup clusterId={cluster.id} />}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Schemas"
        description={isLoading ? undefined : `${subjects.length} subject${subjects.length !== 1 ? "s" : ""} in ${cluster.name}`}
        actions={<RefreshButton queryKeys={[["schema-subjects"]]} />}
      />

      <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-4 h-[calc(100vh-200px)]">
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <SubjectList selectedSubject={selectedSubject} onSelect={setSelectedSubject} />
        </div>

        <div className="flex flex-col gap-4 min-w-0">
          <div className="rounded-xl border border-border bg-card flex-1 overflow-hidden">
            {selectedSubject ? (
              <SchemaViewer subjectName={selectedSubject} />
            ) : (
              <div className="flex flex-col items-center justify-center h-full">
                <EmptyState
                  icon="file-code"
                  title={!isLoading && subjects.length === 0 ? "No schema subjects" : "Select a subject"}
                  description={
                    !isLoading && subjects.length === 0
                      ? "This registry holds no subjects yet. Publish a schema with an Avro, Protobuf or JSON Schema serializer."
                      : `Choose one of the ${subjects.length} subject${subjects.length !== 1 ? "s" : ""} on the left to inspect its schema and version history.`
                  }
                />
              </div>
            )}
          </div>

          {selectedSubject && <VersionHistory subjectName={selectedSubject} />}
        </div>
      </div>
    </div>
  );
}
