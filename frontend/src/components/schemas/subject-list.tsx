import { useState } from "react";
import { SectionTitle } from "@/components/shared/section-title";
import { SearchInput } from "@/components/shared/search-input";
import { cn } from "@/lib/utils";
import { useKafkaQuery } from "@/hooks/use-kafka-query";
import { GetSubjects } from "@/lib/wails-client";

interface SubjectListProps {
  selectedSubject: string | null;
  onSelect: (name: string) => void;
}

export function SubjectList({ selectedSubject, onSelect }: SubjectListProps) {
  const [search, setSearch] = useState("");

  const { data: subjects = [] } = useKafkaQuery(
    ["schema-subjects"],
    GetSubjects,
    { refetchInterval: 30_000 },
  );

  const filtered = subjects.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border">
        <SectionTitle as="h3" className="mb-2">
          Subjects <span className="font-mono tabular-nums text-muted-foreground">{filtered.length}</span>
        </SectionTitle>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Filter"
          disabled={subjects.length === 0}
        />
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        {filtered.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
            {subjects.length === 0
              ? "No subjects registered"
              : "No subjects match filter"}
          </div>
        ) : (
          filtered.map((subject) => (
            <button
              key={subject.name}
              type="button"
              aria-pressed={selectedSubject === subject.name}
              onClick={() => onSelect(subject.name)}
              title={subject.name}
              className={cn(
                "flex w-full h-9 items-center justify-between gap-3 text-left px-4 text-sm transition-colors",
                selectedSubject === subject.name
                  ? "bg-raised text-foreground shadow-[inset_2px_0_0_var(--primary)]"
                  : "text-foreground-secondary hover:text-foreground hover:bg-raised/60"
              )}
            >
              <span className="truncate font-mono">{subject.name}</span>
              <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">v{subject.latestVersion}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
