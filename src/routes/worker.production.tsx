import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { BatchProgress } from "@/components/BatchProgress";
import { DataTable, PageHeader, Panel, SearchBox, SelectInput, StatusBadge, Toolbar, type Column } from "@/components/common";
import { useStore } from "@/context/StoreContext";
import type { Batch } from "@/data/types";
import { formatDate, num } from "@/utils/format";
import { pageHead } from "@/utils/head";

export const Route = createFileRoute("/worker/production")({
  head: () => pageHead("Production Status", "Every production batch with its product, quantity, assigned team and current status."),
  component: ProductionStatus,
});

function ProductionStatus() {
  const { data } = useStore();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const product = (id: string) => data.products.find((p) => p.id === id)?.name ?? "Removed product";
  const team = (ids: string[]) =>
    ids.map((id) => data.workers.find((w) => w.id === id)?.name ?? "Former worker").join(", ") || "Not assigned";

  const rows = data.batches
    .filter((b) => `${b.batchNo} ${product(b.productId)}`.toLowerCase().includes(search.toLowerCase()) && (status === "All" || b.status === status))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const columns: Column<Batch>[] = [
    {
      header: "Production batch",
      cell: (b) => (
        <div>
          <p className="font-semibold">{b.batchNo}</p>
          <p className="text-xs text-muted-foreground">{formatDate(b.date)}</p>
        </div>
      ),
    },
    { header: "Product", cell: (b) => product(b.productId) },
    { header: "Quantity", align: "right", cell: (b) => num(b.quantity) },
    { header: "Assigned team", cell: (b) => <span className="block max-w-64">{team(b.workerIds)}</span> },
    {
      header: "Current status",
      cell: (b) => (
        <div className="flex items-center gap-2">
          <BatchProgress status={b.status} compact />
          <StatusBadge status={b.status} />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Production Status" subtitle="Follow every batch from planned to completed." />
      <Panel>
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Search batch or product" />
          <SelectInput aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44">
            {["All", "Planned", "In Progress", "Completed"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectInput>
        </Toolbar>
        <DataTable columns={columns} rows={rows} rowKey={(b) => b.id} empty="No production batches match your search." pageSize={10} />
      </Panel>
    </>
  );
}
