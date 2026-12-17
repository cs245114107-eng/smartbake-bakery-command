import { createFileRoute } from "@tanstack/react-router";
import { Check, ClipboardList, Flame, Hourglass } from "lucide-react";
import { toast } from "sonner";

import { DataTable, PageHeader, Panel, SelectInput, StatCard, StatusBadge, type Column } from "@/components/common";
import { useStore } from "@/context/StoreContext";
import type { Task, TaskStatus } from "@/data/types";
import { formatDate, num } from "@/utils/format";
import { pageHead } from "@/utils/head";

export const Route = createFileRoute("/worker/")({
  head: () => pageHead("My Tasks", "Production work assigned to you, with quantity, date and status."),
  component: MyTasks,
});

const STATUSES: TaskStatus[] = ["Pending", "In Progress", "Completed"];

function MyTasks() {
  const { data, session, today, setTaskStatus } = useStore();
  const tasks = data.tasks
    .filter((t) => t.workerId === session?.workerId)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const product = (id: string) => data.products.find((p) => p.id === id)?.name ?? "Removed product";
  const batch = (id: string) => data.batches.find((b) => b.id === id);
  const count = (s: TaskStatus) => tasks.filter((t) => t.status === s).length;

  const columns: Column<Task>[] = [
    { header: "Product", cell: (t) => <span className="font-semibold">{product(t.productId)}</span> },
    { header: "Batch", cell: (t) => batch(t.batchId)?.batchNo ?? "—" },
    { header: "Quantity", align: "right", cell: (t) => num(t.quantity) },
    { header: "Assigned date", cell: (t) => (t.date === today ? "Today" : formatDate(t.date)) },
    { header: "Task status", cell: (t) => <StatusBadge status={t.status} /> },
    {
      header: "Update work status",
      cell: (t) => {
        const closed = batch(t.batchId)?.status === "Completed";
        return (
          <SelectInput
            aria-label={`Update status of ${product(t.productId)} task`}
            className="h-9 w-36"
            value={t.status}
            disabled={closed}
            title={closed ? "The batch is completed" : undefined}
            onChange={(e) => {
              const next = e.target.value as TaskStatus;
              setTaskStatus(t.id, next);
              toast.success(`${product(t.productId)} task marked ${next.toLowerCase()}.`);
            }}
          >
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectInput>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader title="My Tasks" subtitle="The production work assigned to you. Update the status as you go." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Assigned work" value={String(tasks.length)} icon={ClipboardList} tone="chocolate" />
        <StatCard label="Pending" value={String(count("Pending"))} icon={Hourglass} tone="warning" />
        <StatCard label="In progress" value={String(count("In Progress"))} icon={Flame} />
        <StatCard label="Completed" value={String(count("Completed"))} icon={Check} tone="success" />
      </div>
      <Panel title="Assigned work">
        <DataTable columns={columns} rows={tasks} rowKey={(t) => t.id} empty="No work has been assigned to you yet." pageSize={10} />
      </Panel>
    </>
  );
}
