import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CalendarDays, IndianRupee, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { BarTrend } from "@/components/Charts";
import {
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
import { WASTE_REASONS } from "@/data/seed";
import type { WasteKind, WasteRecord } from "@/data/types";
import { addDays, formatDate, money, monthKey, monthLabel, num, shortDate } from "@/utils/format";
import { pageHead } from "@/utils/head";
import { expiryLabel } from "@/utils/stock";

export const Route = createFileRoute("/admin/waste")({
  head: () =>
    pageHead("Waste & Expiry Management", "Record wasted and expired bakery products, see the estimated loss and the daily and monthly waste analysis."),
  component: WastePage,
});

interface WasteForm {
  kind: WasteKind;
  productId: string;
  quantity: string;
  date: string;
  expiryDate: string;
  reason: string;
  loss: string;
}

function WastePage() {
  const { data, today, stock, expiry, addWaste } = useStore();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("All");
  const [form, setForm] = useState<WasteForm | null>(null);
  const [error, setError] = useState("");

  const product = (id: string) => data.products.find((p) => p.id === id);
  const month = monthKey(today);
  const todayWaste = data.waste.filter((w) => w.date === today);
  const monthWaste = data.waste.filter((w) => monthKey(w.date) === month);
  const units = (list: WasteRecord[]) => list.reduce((sum, w) => sum + w.quantity, 0);
  const loss = (list: WasteRecord[]) => list.reduce((sum, w) => sum + w.loss, 0);

  const daily = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, i - 13);
    return { label: shortDate(date), value: units(data.waste.filter((w) => w.date === date)) };
  });
  const months = [...new Set(data.waste.map((w) => monthKey(w.date)))].sort().reverse();

  const rows = data.waste
    .filter((w) => {
      const text = `${product(w.productId)?.name ?? ""} ${w.reason}`.toLowerCase();
      return text.includes(search.toLowerCase()) && (kind === "All" || w.kind === kind);
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const open = (preset: Partial<WasteForm> = {}) => {
    setError("");
    setForm({
      kind: "Waste",
      productId: data.products[0]?.id ?? "",
      quantity: "",
      date: today,
      expiryDate: "",
      reason: WASTE_REASONS[1] ?? "Burnt in oven",
      loss: "",
      ...preset,
    });
  };

  const autoLoss = form ? (toNumber(form.quantity) || 0) * (product(form.productId)?.cost ?? 0) : 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (form.kind === "Expired" && !form.expiryDate) return setError("Choose the expiry date.");
    const result = addWaste({
      kind: form.kind,
      productId: form.productId,
      quantity: toNumber(form.quantity),
      date: form.date,
      expiryDate: form.kind === "Expired" ? form.expiryDate : "",
      reason: form.reason,
      loss: form.loss.trim() === "" ? Math.round(autoLoss * 100) / 100 : toNumber(form.loss),
    });
    if (!result.ok) return setError(result.error);
    toast.success(`${form.quantity} ${product(form.productId)?.name ?? "items"} recorded as ${form.kind.toLowerCase()} and removed from finished stock.`);
    setForm(null);
  };

  const columns: Column<WasteRecord>[] = [
    { header: "Waste date", cell: (w) => formatDate(w.date) },
    { header: "Product", cell: (w) => <span className="font-semibold">{product(w.productId)?.name ?? "Removed product"}</span> },
    { header: "Type", cell: (w) => <StatusBadge status={w.kind} /> },
    { header: "Quantity", align: "right", cell: (w) => num(w.quantity) },
    { header: "Expiry date", cell: (w) => formatDate(w.expiryDate) },
    { header: "Reason", cell: (w) => w.reason },
    { header: "Estimated loss", align: "right", cell: (w) => money(w.loss) },
  ];

  return (
    <>
      <PageHeader title="Waste & Expiry Management" subtitle="Record what could not be sold and see what it costs the bakery.">
        <Button variant="outline" onClick={() => open({ kind: "Expired", reason: "Expired", expiryDate: today })}>
          <CalendarDays /> Record Expired
        </Button>
        <Button onClick={() => open()}>
          <Plus /> Record Waste
        </Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Waste today" value={num(units(todayWaste))} hint={`${money(loss(todayWaste))} estimated loss`} icon={Trash2} tone="danger" />
        <StatCard label="Waste this month" value={num(units(monthWaste))} hint={monthLabel(month, true)} icon={CalendarDays} tone="warning" />
        <StatCard label="Loss this month" value={money(loss(monthWaste))} icon={IndianRupee} tone="chocolate" />
        <StatCard label="Expiry alerts" value={String(expiry.length)} hint="Batches expired or expiring within a day" icon={AlertTriangle} />
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Daily waste analysis" subtitle="Pieces wasted or expired in the last 14 days">
          <BarTrend data={daily} name="Pieces wasted" height={230} />
        </Panel>
        <Panel title="Products approaching expiry" subtitle="Record them as expired once they are taken off the shelf.">
          {expiry.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nothing is close to expiry.</p>
          ) : (
            <ul className="space-y-2">
              {expiry.map((e) => (
                <li key={e.batchId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border p-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{product(e.productId)?.name ?? "Product"} · {num(e.quantity)} pcs</p>
                    <p className={`text-xs ${e.daysLeft <= 0 ? "text-destructive" : "text-warning"}`}>
                      {expiryLabel(e.daysLeft)} · batch {e.batchNo}
                    </p>
                  </div>
                  {e.daysLeft <= 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        open({
                          kind: "Expired",
                          productId: e.productId,
                          quantity: String(Math.min(e.quantity, Math.max(0, stock[e.productId]?.available ?? 0))),
                          expiryDate: e.expiryDate,
                          reason: "Expired",
                        })
                      }
                    >
                      Record
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Monthly waste analysis" className="mb-6">
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="bg-secondary/70 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2.5">Month</th>
                <th scope="col" className="px-3 py-2.5 text-right">Wasted</th>
                <th scope="col" className="px-3 py-2.5 text-right">Expired</th>
                <th scope="col" className="px-3 py-2.5 text-right">Total pieces</th>
                <th scope="col" className="px-3 py-2.5 text-right">Estimated loss</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {months.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">No waste recorded yet.</td></tr>
              )}
              {months.map((m) => {
                const list = data.waste.filter((w) => monthKey(w.date) === m);
                return (
                  <tr key={m}>
                    <td className="px-3 py-2.5 font-semibold">{monthLabel(m, true)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{num(units(list.filter((w) => w.kind === "Waste")))}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{num(units(list.filter((w) => w.kind === "Expired")))}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{num(units(list))}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{money(loss(list))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Waste history">
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Search product or reason" />
          <SelectInput aria-label="Filter by type" value={kind} onChange={(e) => setKind(e.target.value)} className="sm:w-40">
            {["All", "Waste", "Expired"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </SelectInput>
        </Toolbar>
        <DataTable columns={columns} rows={rows} rowKey={(w) => w.id} empty="No waste records match your search." pageSize={10} />
      </Panel>

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.kind === "Expired" ? "Record Expired Products" : "Record Waste"}
        description="Finished stock is checked first, then reduced when the record is saved."
      >
        {form && (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type">
                <SelectInput
                  value={form.kind}
                  onChange={(e) => {
                    const next = e.target.value as WasteKind;
                    setForm((f) =>
                      f ? { ...f, kind: next, reason: next === "Expired" ? "Expired" : f.reason, expiryDate: next === "Expired" ? f.expiryDate || today : "" } : f,
                    );
                  }}
                >
                  <option>Waste</option>
                  <option>Expired</option>
                </SelectInput>
              </Field>
              <Field label="Product" hint={`${Math.max(0, stock[form.productId]?.available ?? 0)} in stock`}>
                <SelectInput value={form.productId} onChange={(e) => setForm((f) => (f ? { ...f, productId: e.target.value } : f))}>
                  {data.products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Quantity">
                <TextInput type="number" min="1" step="1" value={form.quantity} onChange={(e) => setForm((f) => (f ? { ...f, quantity: e.target.value } : f))} />
              </Field>
              <Field label="Waste date">
                <TextInput type="date" max={today} value={form.date} onChange={(e) => setForm((f) => (f ? { ...f, date: e.target.value } : f))} />
              </Field>
              {form.kind === "Expired" && (
                <Field label="Expiry date">
                  <TextInput type="date" value={form.expiryDate} onChange={(e) => setForm((f) => (f ? { ...f, expiryDate: e.target.value } : f))} />
                </Field>
              )}
              <Field label="Waste reason">
                <SelectInput value={form.reason} onChange={(e) => setForm((f) => (f ? { ...f, reason: e.target.value } : f))}>
                  {WASTE_REASONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Estimated loss (₹)" hint={`Leave empty to use production cost: ${money(autoLoss)}`} className={form.kind === "Expired" ? "sm:col-span-2" : ""}>
                <TextInput type="number" min="0" step="any" value={form.loss} onChange={(e) => setForm((f) => (f ? { ...f, loss: e.target.value } : f))} />
              </Field>
            </div>
            <FormError message={error} />
            <FormActions onCancel={() => setForm(null)} submitLabel="Save record" />
          </form>
        )}
      </Modal>
    </>
  );
}
