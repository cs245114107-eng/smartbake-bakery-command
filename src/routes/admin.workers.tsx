import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarPlus, IndianRupee, Pencil, Plus, Users, Wallet } from "lucide-react";
import { toast } from "sonner";

import {
  DataTable,
  Field,
  FormActions,
  FormError,
  Modal,
  PageHeader,
  Panel,
  SearchBox,
  Segmented,
  SelectInput,
  StatCard,
  StatusBadge,
  TextInput,
  Toolbar,
  toNumber,
  type Column,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { useStore } from "@/context/StoreContext";
import { PAYMENT_METHODS } from "@/data/seed";
import type { SalaryRecord, Worker } from "@/data/types";
import { formatDate, money, monthKey, monthLabel } from "@/utils/format";
import { pageHead } from "@/utils/head";

export const Route = createFileRoute("/admin/workers")({
  head: () =>
    pageHead("Worker & Salary Management", "Bakery staff details, monthly salaries, payment dates, methods and salary history."),
  component: WorkersPage,
});

const tabs = ["Workers", "Salary Payments"] as const;
const blank = { id: "", code: "", name: "", designation: "", phone: "", joinDate: "", salary: "" };

function WorkersPage() {
  const { data, today, saveWorker, generateSalaries, paySalary } = useStore();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Workers");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [workerFilter, setWorkerFilter] = useState("All");
  const [form, setForm] = useState<typeof blank | null>(null);
  const [error, setError] = useState("");
  const [month, setMonth] = useState(monthKey(today));
  const [paying, setPaying] = useState<SalaryRecord | null>(null);
  const [payForm, setPayForm] = useState({ paidOn: today, method: PAYMENT_METHODS[0] ?? "Cash" });
  const [payError, setPayError] = useState("");

  const worker = (id: string) => data.workers.find((w) => w.id === id);
  const pending = data.salaries.filter((s) => s.status === "Pending");
  const paidThisMonth = data.salaries
    .filter((s) => s.status === "Paid" && monthKey(s.paidOn) === monthKey(today))
    .reduce((sum, s) => sum + s.amount, 0);

  const workerRows = data.workers.filter((w) =>
    `${w.code} ${w.name} ${w.designation}`.toLowerCase().includes(search.toLowerCase()),
  );
  const salaryRows = data.salaries
    .filter((s) => {
      const name = worker(s.workerId)?.name ?? "";
      return (
        name.toLowerCase().includes(search.toLowerCase()) &&
        (statusFilter === "All" || s.status === statusFilter) &&
        (workerFilter === "All" || s.workerId === workerFilter)
      );
    })
    .sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0));

  const set = (key: keyof typeof blank) => (e: { target: { value: string } }) =>
    setForm((f) => (f ? { ...f, [key]: e.target.value } : f));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const result = saveWorker({ ...form, name: form.name.trim(), designation: form.designation.trim(), phone: form.phone.trim(), salary: toNumber(form.salary) });
    if (!result.ok) return setError(result.error);
    toast.success(form.id ? `${form.name} updated.` : `${form.name} added to the team.`);
    setForm(null);
  };

  const submitPay = (e: FormEvent) => {
    e.preventDefault();
    if (!paying) return;
    const result = paySalary(paying.id, payForm.paidOn, payForm.method);
    if (!result.ok) return setPayError(result.error);
    toast.success(`${money(paying.amount)} paid to ${worker(paying.workerId)?.name ?? "worker"}.`);
    setPaying(null);
  };

  const workerColumns: Column<Worker>[] = [
    { header: "Worker ID", cell: (w) => <span className="font-semibold">{w.code}</span> },
    { header: "Name", cell: (w) => w.name },
    { header: "Designation", cell: (w) => w.designation },
    { header: "Contact", cell: (w) => w.phone },
    { header: "Joined", cell: (w) => formatDate(w.joinDate) },
    { header: "Monthly salary", align: "right", cell: (w) => money(w.salary) },
    {
      header: "Actions",
      align: "right",
      cell: (w) => (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Edit ${w.name}`}
          onClick={() => { setError(""); setForm({ ...w, salary: String(w.salary) }); }}
        >
          <Pencil />
        </Button>
      ),
    },
  ];

  const salaryColumns: Column<SalaryRecord>[] = [
    {
      header: "Worker",
      cell: (s) => (
        <div>
          <p className="font-semibold">{worker(s.workerId)?.name ?? "Former worker"}</p>
          <p className="text-xs text-muted-foreground">{worker(s.workerId)?.code}</p>
        </div>
      ),
    },
    { header: "Month", cell: (s) => monthLabel(s.month, true) },
    { header: "Amount", align: "right", cell: (s) => money(s.amount) },
    { header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
    { header: "Payment date", cell: (s) => formatDate(s.paidOn) },
    { header: "Method", cell: (s) => s.method || "—" },
    {
      header: "Actions",
      align: "right",
      cell: (s) =>
        s.status === "Pending" ? (
          <Button
            size="sm"
            onClick={() => { setPayError(""); setPayForm({ paidOn: today, method: PAYMENT_METHODS[0] ?? "Cash" }); setPaying(s); }}
          >
            <Wallet /> Pay
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">Settled</span>
        ),
    },
  ];

  return (
    <>
      <PageHeader title="Worker & Salary Management" subtitle="Your bakery team, what each person earns and what has been paid.">
        <Button onClick={() => { setError(""); setForm({ ...blank, joinDate: today }); }}>
          <Plus /> Add Worker
        </Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total workers" value={String(data.workers.length)} icon={Users} />
        <StatCard label="Monthly payroll" value={money(data.workers.reduce((s, w) => s + w.salary, 0))} icon={IndianRupee} tone="chocolate" />
        <StatCard label="Pending salaries" value={money(pending.reduce((s, x) => s + x.amount, 0))} hint={`${pending.length} payment${pending.length === 1 ? "" : "s"} to make`} icon={Wallet} tone="warning" />
        <StatCard label="Paid this month" value={money(paidThisMonth)} icon={Wallet} tone="success" />
      </div>

      <Segmented options={tabs} value={tab} onChange={setTab} label="Worker views" />

      {tab === "Workers" ? (
        <Panel>
          <Toolbar>
            <SearchBox value={search} onChange={setSearch} placeholder="Search name, ID or designation" />
          </Toolbar>
          <DataTable columns={workerColumns} rows={workerRows} rowKey={(w) => w.id} empty="No workers match your search." pageSize={10} />
        </Panel>
      ) : (
        <Panel title="Salary history" subtitle="Create the month's salary entries, then mark each one paid.">
          <Toolbar>
            <SearchBox value={search} onChange={setSearch} placeholder="Search worker" />
            <SelectInput aria-label="Filter by worker" value={workerFilter} onChange={(e) => setWorkerFilter(e.target.value)} className="sm:w-44">
              <option value="All">All workers</option>
              {data.workers.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </SelectInput>
            <SelectInput aria-label="Filter by payment status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:w-36">
              {["All", "Paid", "Pending"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectInput>
            <div className="flex gap-2 sm:ml-auto">
              <TextInput aria-label="Salary month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="sm:w-40" />
              <Button
                variant="outline"
                onClick={() => {
                  const result = generateSalaries(month);
                  if (result.ok) toast.success(`Salary entries created for ${monthLabel(month, true)}.`);
                  else toast.error(result.error);
                }}
              >
                <CalendarPlus /> Create salaries
              </Button>
            </div>
          </Toolbar>
          <DataTable columns={salaryColumns} rows={salaryRows} rowKey={(s) => s.id} empty="No salary records match your filters." pageSize={10} />
        </Panel>
      )}

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.id ? "Edit Worker" : "Add Worker"}
        description={form?.id ? `Worker ID ${form.code}` : "The Worker ID is created automatically."}
      >
        {form && (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <TextInput value={form.name} onChange={set("name")} />
              </Field>
              <Field label="Designation">
                <TextInput value={form.designation} onChange={set("designation")} placeholder="e.g. Oven Operator" />
              </Field>
              <Field label="Contact number">
                <TextInput type="tel" value={form.phone} onChange={set("phone")} placeholder="98765 43210" />
              </Field>
              <Field label="Joining date">
                <TextInput type="date" value={form.joinDate} onChange={set("joinDate")} />
              </Field>
              <Field label="Monthly salary (₹)" className="sm:col-span-2">
                <TextInput type="number" min="0" step="any" value={form.salary} onChange={set("salary")} />
              </Field>
            </div>
            <FormError message={error} />
            <FormActions onCancel={() => setForm(null)} submitLabel={form.id ? "Save changes" : "Add worker"} />
          </form>
        )}
      </Modal>

      <Modal
        open={paying !== null}
        onClose={() => setPaying(null)}
        title="Pay salary"
        description={paying ? `${money(paying.amount)} to ${worker(paying.workerId)?.name ?? "worker"} for ${monthLabel(paying.month, true)}` : ""}
      >
        <form onSubmit={submitPay} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Payment date">
              <TextInput type="date" value={payForm.paidOn} onChange={(e) => setPayForm((f) => ({ ...f, paidOn: e.target.value }))} />
            </Field>
            <Field label="Payment method">
              <SelectInput value={payForm.method} onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </SelectInput>
            </Field>
          </div>
          <FormError message={payError} />
          <FormActions onCancel={() => setPaying(null)} submitLabel="Mark as paid" />
        </form>
      </Modal>
    </>
  );
}
