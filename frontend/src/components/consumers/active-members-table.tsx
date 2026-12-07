import { type ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/shared/data-table";
import { CopyableText } from "@/components/shared/copyable-text";
import { SectionTitle } from "@/components/shared/section-title";
import type { ConsumerGroupMember } from "@/types/kafka";

const columns: ColumnDef<ConsumerGroupMember, unknown>[] = [
  {
    accessorKey: "clientId",
    header: "Client ID",
    cell: ({ row }) => (
      <CopyableText
        value={row.original.clientId}
        textClassName="text-foreground font-medium max-w-[320px]"
        copyLabel="Copy client ID"
      />
    ),
  },
  {
    accessorKey: "host",
    header: "Host IP",
    cell: ({ row }) => (
      <CopyableText
        value={row.original.host}
        textClassName="text-foreground max-w-[240px]"
        copyLabel="Copy host IP"
      />
    ),
  },
  {
    accessorKey: "assignedPartitions",
    header: "Assigned partitions",
    cell: ({ row }) => (
      <span className="font-mono text-xs tabular-nums text-foreground-secondary">
        {row.original.assignedPartitions.join(", ")}
      </span>
    ),
  },
];

interface ActiveMembersTableProps {
  members: ConsumerGroupMember[];
}

export function ActiveMembersTable({ members }: ActiveMembersTableProps) {
  return (
    <div>
      <SectionTitle className="mb-3">Active members ({members.length})</SectionTitle>
      <DataTable data={members} columns={columns} />
    </div>
  );
}
