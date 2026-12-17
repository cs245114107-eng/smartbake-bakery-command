import { createFileRoute } from "@tanstack/react-router";
import { Hourglass, IndianRupee, Wallet } from "lucide-react";

import { DataTable, PageHeader, Panel, StatCard, StatusBadge, type Column } from "@/components/common";
import { useStore } from "@/context/StoreContext";
import type { SalaryRecord } from "@/data/types";
import { formatDate, money, monthLabel } from "@/utils/format";
import { pageHead } from "@/utils/head";

export const Route = createFileRoute("/worker/salary")({
  head: () => pageHead("My Salary", "Your monthly salary, received and pending amounts, payment dates and salary history."),
  component: MySalary,
});

function MySalary() {
  const { data, session } = useStore();
  const worker = data.workers.find((w) => w.id === session?.workerId);
  const records = data.salaries
    .filter((s) => s.workerId === session?.workerId)
    .sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0));
  const total = (status: string) => records.filter((s) => s.status === status).reduce((sum, s) => sum + s.amount, 0);
  const lastPaid = records.find((s) => s.status === "Paid");

  const columns: Column<SalaryRecord>[] = [
    { header: "Month", cell: (s) => <span className="font-semibold">{monthLabel(s.month, true)}</span> },
    { header: "Amount", align: "right", cell: (s) => money(s.amount) },
    { header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
    { header: "Payment date", cell: (s) => formatDate(s.paidOn) },
    { header: "Payment method", cell: (s) => s.method || "—" },
  ];

  return (
    <>
      <PageHeader title="My Salary" subtitle={worker ? `${worker.name} · ${worker.designation} · ${worker.code}` : "Your salary details"} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Monthly salary" value={money(worker?.salary ?? 0)} icon={IndianRupee} tone="chocolate" />
        <StatCard label="Received amount" value={money(total("Paid"))} hint={lastPaid ? `Last paid on ${formatDate(lastPaid.paidOn)} by ${lastPaid.method}` : "No payments yet"} icon={Wallet} tone="success" />
        <StatCard label="Pending amount" value={money(total("Pending"))} icon={Hourglass} tone="warning" />
      </div>
      <Panel title="Salary history">
        <DataTable columns={columns} rows={records} rowKey={(s) => s.id} empty="No salary records yet." pageSize={12} />
      </Panel>
    </>
  );
}
