import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, ClipboardList, Eye, Flame, IndianRupee, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { BatchProgress } from "@/components/BatchProgress";
import {
  ConfirmDialog,
  DataTable,
  Field,
  FormActions,
  FormError,
  Modal,
  PageHeader,
  Panel,
  SearchBox,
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
import type { Batch, RecipeItem } from "@/data/types";
import { formatDate, money, monthKey, qty } from "@/utils/format";
import { pageHead } from "@/utils/head";
import { batchCost, materialCost, materialsNeeded, nextBatchNo } from "@/utils/stock";

export const Route = createFileRoute("/admin/production")({
  head: () =>
    pageHead("Production Management", "Plan bakery batches, track them from planned to completed and see the raw materials and cost of each batch."),
  component: ProductionPage,
});

interface BatchForm {
  date: string;
  productId: string;
  batchNo: string;
  quantity: string;
  workerIds: string[];
  labour: string;
  other: string;
}

function ProductionPage() {
  const { data, today, addBatch, setBatchStatus, deleteBatch } = useStore();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [form, setForm] = useState<BatchForm | null>(null);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<Batch | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const product = (id: string) => data.products.find((p) => p.id === id);
  const material = (id: string) => data.materials.find((m) => m.id === id);
  const workerName = (id: string) => data.workers.find((w) => w.id === id)?.name ?? "Former worker";
  const viewing = data.batches.find((b) => b.id === viewingId) ?? null;

  const rows = data.batches
    .filter((b) => {
      const text = `${b.batchNo} ${product(b.productId)?.name ?? ""}`.toLowerCase();
      return text.includes(search.toLowerCase()) && (status === "All" || b.status === status);
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const count = (s: string) => data.batches.filter((b) => b.status === s).length;
  const producedToday = data.batches
    .filter((b) => b.date === today && b.status === "Completed")
    .reduce((sum, b) => sum + b.quantity, 0);
  const monthCost = data.batches
    .filter((b) => monthKey(b.date) === monthKey(today))
    .reduce((sum, b) => sum + batchCost(data.materials, b), 0);

  const openNew = () => {
    setError("");
    setForm({
      date: today,
      productId: data.products[0]?.id ?? "",
      batchNo: nextBatchNo(data.batches, today),
      quantity: "",
      workerIds: [],
      labour: "",
      other: "",
    });
  };

  const formProduct = form ? product(form.productId) : undefined;
  const formQty = form ? Math.max(0, toNumber(form.quantity) || 0) : 0;
  const needed: RecipeItem[] = formProduct ? materialsNeeded(formProduct.recipe, formQty) : [];
  const formMaterialCost = materialCost(data.materials, needed);
  const formTotal = formMaterialCost + (form ? toNumber(form.labour) || 0 : 0) + (form ? toNumber(form.other) || 0 : 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const result = addBatch({
      batchNo: form.batchNo,
      productId: form.productId,
      date: form.date,
      quantity: toNumber(form.quantity),
      workerIds: form.workerIds,
      labour: form.labour.trim() === "" ? 0 : toNumber(form.labour),
      other: form.other.trim() === "" ? 0 : toNumber(form.other),
    });
    if (!result.ok) return setError(result.error);
    toast.success(`Batch ${form.batchNo} planned. Tasks sent to ${form.workerIds.length} worker${form.workerIds.length === 1 ? "" : "s"}.`);
    setForm(null);
  };

  const advance = (b: Batch) => {
    const next = b.status === "Planned" ? "In Progress" : "Completed";
    const result = setBatchStatus(b.id, next);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(
      next === "Completed"
        ? `${b.batchNo} completed. ${b.quantity} ${product(b.productId)?.name ?? "items"} added to finished stock and raw materials deducted.`
        : `${b.batchNo} is now in the oven.`,
    );
  };

  const columns: Column<Batch>[] = [
    {
      header: "Batch",
      cell: (b) => (
        <div>
          <p className="font-semibold">{b.batchNo}</p>
          <p className="text-xs text-muted-foreground">{formatDate(b.date)}</p>
        </div>
      ),
    },
    { header: "Product", cell: (b) => product(b.productId)?.name ?? "Removed product" },
    { header: "Quantity", align: "right", cell: (b) => String(b.quantity) },
    { header: "Workers", align: "right", cell: (b) => String(b.workerIds.length) },
    { header: "Total cost", align: "right", cell: (b) => money(batchCost(data.materials, b)) },
    {
      header: "Progress",
      cell: (b) => (
        <div className="flex items-center gap-2">
          <BatchProgress status={b.status} compact />
          <StatusBadge status={b.status} />
        </div>
      ),
    },
    {
      header: "Actions",
      align: "right",
      cell: (b) => (
        <div className="flex justify-end gap-1">
          {b.status !== "Completed" && (
            <Button variant="outline" size="sm" onClick={() => advance(b)}>
              {b.status === "Planned" ? <><Play /> Start</> : <><Check /> Complete</>}
            </Button>
          )}
          <Button variant="ghost" size="icon" aria-label={`View ${b.batchNo}`} onClick={() => setViewingId(b.id)}>
            <Eye />
          </Button>
          {b.status !== "Completed" && (
            <Button variant="ghost" size="icon" aria-label={`Delete ${b.batchNo}`} onClick={() => setRemoving(b)}>
              <Trash2 className="text-destructive" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Production Management" subtitle="Plan a batch, send it to the oven and complete it to update stock.">
        <Button onClick={openNew}>
          <Plus /> New Production Entry
        </Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Planned" value={String(count("Planned"))} icon={ClipboardList} tone="chocolate" />
        <StatCard label="In progress" value={String(count("In Progress"))} icon={Flame} />
        <StatCard label="Produced today" value={String(producedToday)} hint="Pieces from completed batches" icon={Check} tone="success" />
        <StatCard label="Cost this month" value={money(monthCost)} hint="Materials, labour and other expenses" icon={IndianRupee} tone="warning" />
      </div>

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

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title="New Production Entry"
        description="Raw materials are worked out from the recipe and checked against stock."
        wide
      >
        {form && (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Production date">
                <TextInput
                  type="date"
                  value={form.date}
                  onChange={(e) => {
                    const date = e.target.value;
                    setForm((f) => (f ? { ...f, date, batchNo: date ? nextBatchNo(data.batches, date) : f.batchNo } : f));
                  }}
                />
              </Field>
              <Field label="Batch number">
                <TextInput value={form.batchNo} onChange={(e) => setForm((f) => (f ? { ...f, batchNo: e.target.value } : f))} />
              </Field>
              <Field label="Product">
                <SelectInput value={form.productId} onChange={(e) => setForm((f) => (f ? { ...f, productId: e.target.value } : f))}>
                  {data.products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Production quantity">
                <TextInput type="number" min="1" step="1" value={form.quantity} onChange={(e) => setForm((f) => (f ? { ...f, quantity: e.target.value } : f))} />
              </Field>
            </div>

            <div>
              <p className="mb-1.5 text-sm font-medium">Raw materials used</p>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead className="bg-secondary/70 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2">Material</th>
                      <th scope="col" className="px-3 py-2 text-right">Needed</th>
                      <th scope="col" className="px-3 py-2 text-right">In stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {needed.length === 0 && (
                      <tr><td colSpan={3} className="px-3 py-4 text-center text-muted-foreground">This product has no recipe yet.</td></tr>
                    )}
                    {needed.map((n) => {
                      const m = material(n.materialId);
                      const short = n.quantity > (m?.quantity ?? 0);
                      return (
                        <tr key={n.materialId}>
                          <td className="px-3 py-2 font-medium">{m?.name ?? "Removed material"}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{qty(n.quantity)} {m?.unit}</td>
                          <td className={`px-3 py-2 text-right tabular-nums ${short ? "font-semibold text-destructive" : ""}`}>
                            {qty(m?.quantity ?? 0)} {m?.unit}{short ? " (short)" : ""}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">Workers involved</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {data.workers.map((w) => (
                  <label key={w.id} className="flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 accent-(--orange)"
                      checked={form.workerIds.includes(w.id)}
                      onChange={(e) =>
                        setForm((f) =>
                          f
                            ? { ...f, workerIds: e.target.checked ? [...f.workerIds, w.id] : f.workerIds.filter((id) => id !== w.id) }
                            : f,
                        )
                      }
                    />
                    <span className="min-w-0 truncate">{w.name} <span className="text-muted-foreground">· {w.designation}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Labour expense (₹)">
                <TextInput type="number" min="0" step="any" value={form.labour} onChange={(e) => setForm((f) => (f ? { ...f, labour: e.target.value } : f))} />
              </Field>
              <Field label="Other expenses (₹)" hint="Gas, electricity, packing">
                <TextInput type="number" min="0" step="any" value={form.other} onChange={(e) => setForm((f) => (f ? { ...f, other: e.target.value } : f))} />
              </Field>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/70 px-4 py-3 text-sm">
              <span>Materials {money(formMaterialCost)} + labour and other expenses</span>
              <span className="font-display text-lg font-semibold">Total production cost: {money(formTotal)}</span>
            </div>

            <FormError message={error} />
            <FormActions onCancel={() => setForm(null)} submitLabel="Plan batch" />
          </form>
        )}
      </Modal>

      <Modal
        open={viewing !== null}
        onClose={() => setViewingId(null)}
        title={viewing ? `Batch ${viewing.batchNo}` : "Batch"}
        description={viewing ? `${viewing.quantity} ${product(viewing.productId)?.name ?? "items"} on ${formatDate(viewing.date)}` : ""}
        wide
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-3">
              <BatchProgress status={viewing.status} />
              <StatusBadge status={viewing.status} />
            </div>
            <div>
              <p className="mb-1 font-medium">Raw materials used</p>
              <ul className="divide-y divide-border rounded-xl border border-border">
                {viewing.materialsUsed.map((u) => {
                  const m = material(u.materialId);
                  return (
                    <li key={u.materialId} className="flex justify-between gap-3 px-3 py-2">
                      <span>{m?.name ?? "Removed material"}</span>
                      <span className="tabular-nums">{qty(u.quantity)} {m?.unit}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <p className="mb-1 font-medium">Workers involved</p>
              <p className="text-muted-foreground">{viewing.workerIds.map(workerName).join(", ") || "No workers assigned"}</p>
            </div>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Materials", materialCost(data.materials, viewing.materialsUsed)],
                ["Labour", viewing.labour],
                ["Other", viewing.other],
                ["Total cost", batchCost(data.materials, viewing)],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-xl bg-secondary/70 p-3">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="font-display text-lg font-semibold">{money(Number(value))}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={removing !== null}
        title="Delete batch?"
        message={`Batch ${removing?.batchNo ?? ""} and its worker tasks will be removed.`}
        confirmLabel="Delete"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          const result = deleteBatch(removing.id);
          if (result.ok) toast.success(`Batch ${removing.batchNo} deleted.`);
          else toast.error(result.error);
          setRemoving(null);
        }}
      />
    </>
  );
}
