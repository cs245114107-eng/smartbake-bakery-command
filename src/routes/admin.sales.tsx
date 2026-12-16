import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, IndianRupee, Plus, Receipt, Store } from "lucide-react";
import { toast } from "sonner";

import { AreaTrend } from "@/components/Charts";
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
  TextInput,
  Toolbar,
  toNumber,
  type Column,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { useStore } from "@/context/StoreContext";
import { SALES_CHANNELS } from "@/data/seed";
import type { Sale, SalesChannel } from "@/data/types";
import { addDays, formatDate, money, monthKey, monthLabel, shortDate } from "@/utils/format";
import { pageHead } from "@/utils/head";

export const Route = createFileRoute("/admin/sales")({
  head: () =>
    pageHead("Sales Management", "Record direct customer sales, shop supply and bulk orders, with daily and monthly revenue."),
  component: SalesPage,
});

interface SaleForm {
  productId: string;
  customer: string;
  quantity: string;
  unitPrice: string;
  date: string;
  channel: SalesChannel;
}

const amount = (s: Sale) => s.quantity * s.unitPrice;

function SalesPage() {
  const { data, today, stock, addSale } = useStore();
  const [search, setSearch] = useState("");
  const [channel, setChannel] = useState("All");
  const [form, setForm] = useState<SaleForm | null>(null);
  const [error, setError] = useState("");

  const product = (id: string) => data.products.find((p) => p.id === id);
  const todaySales = data.sales.filter((s) => s.date === today);
  const monthSales = data.sales.filter((s) => monthKey(s.date) === monthKey(today));
  const sum = (list: Sale[]) => list.reduce((total, s) => total + amount(s), 0);
  const topChannel = SALES_CHANNELS.map((c) => ({ c, total: sum(monthSales.filter((s) => s.channel === c)) })).sort(
    (a, b) => b.total - a.total,
  )[0];

  const daily = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, i - 13);
    return { label: shortDate(date), value: Math.round(sum(data.sales.filter((s) => s.date === date))) };
  });

  const rows = data.sales
    .filter((s) => {
      const text = `${s.customer} ${product(s.productId)?.name ?? ""}`.toLowerCase();
      return text.includes(search.toLowerCase()) && (channel === "All" || s.channel === channel);
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const openNew = () => {
    const first = data.products[0];
    setError("");
    setForm({
      productId: first?.id ?? "",
      customer: "",
      quantity: "",
      unitPrice: first ? String(first.price) : "",
      date: today,
      channel: "Direct Customer",
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const result = addSale({
      productId: form.productId,
      customer: form.customer,
      quantity: toNumber(form.quantity),
      unitPrice: toNumber(form.unitPrice),
      date: form.date,
      channel: form.channel,
    });
    if (!result.ok) return setError(result.error);
    toast.success(`Sale recorded. ${form.quantity} ${product(form.productId)?.name ?? "items"} taken out of finished stock.`);
    setForm(null);
  };

  const available = form ? (stock[form.productId]?.available ?? 0) : 0;
  const formTotal = form ? (toNumber(form.quantity) || 0) * (toNumber(form.unitPrice) || 0) : 0;

  const columns: Column<Sale>[] = [
    { header: "Date", cell: (s) => formatDate(s.date) },
    { header: "Customer", cell: (s) => <span className="font-semibold">{s.customer}</span> },
    { header: "Product", cell: (s) => product(s.productId)?.name ?? "Removed product" },
    { header: "Channel", cell: (s) => s.channel },
    { header: "Quantity", align: "right", cell: (s) => String(s.quantity) },
    { header: "Unit price", align: "right", cell: (s) => money(s.unitPrice) },
    { header: "Total amount", align: "right", cell: (s) => <span className="font-semibold">{money(amount(s))}</span> },
  ];

  return (
    <>
      <PageHeader title="Sales Management" subtitle="Counter sales, shop supply and bulk orders in one sales book.">
        <Button onClick={openNew}>
          <Plus /> Record New Sale
        </Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Daily revenue" value={money(sum(todaySales))} hint={`${todaySales.length} sale${todaySales.length === 1 ? "" : "s"} today`} icon={IndianRupee} tone="success" />
        <StatCard label="Monthly revenue" value={money(sum(monthSales))} hint={monthLabel(monthKey(today), true)} icon={CalendarDays} />
        <StatCard label="Sales this month" value={String(monthSales.length)} icon={Receipt} tone="chocolate" />
        <StatCard label="Top channel" value={topChannel && topChannel.total > 0 ? topChannel.c : "—"} hint={topChannel ? `${money(topChannel.total)} this month` : ""} icon={Store} tone="warning" />
      </div>

      <Panel title="Daily revenue" subtitle="Last 14 days" className="mb-6">
        <AreaTrend data={daily} name="Revenue" format={money} height={220} />
      </Panel>

      <Panel title="Sales history">
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Search customer or product" />
          <SelectInput aria-label="Filter by sales channel" value={channel} onChange={(e) => setChannel(e.target.value)} className="sm:w-48">
            {["All", ...SALES_CHANNELS].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </SelectInput>
        </Toolbar>
        <DataTable columns={columns} rows={rows} rowKey={(s) => s.id} empty="No sales match your search." pageSize={10} />
      </Panel>

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title="Record New Sale"
        description="Finished stock is checked first, then reduced when the sale is saved."
      >
        {form && (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Customer name" className="sm:col-span-2">
                <TextInput value={form.customer} onChange={(e) => setForm((f) => (f ? { ...f, customer: e.target.value } : f))} placeholder="e.g. Walk-in customer" />
              </Field>
              <Field label="Product" hint={`${Math.max(0, available)} in stock`}>
                <SelectInput
                  value={form.productId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setForm((f) => (f ? { ...f, productId: id, unitPrice: String(product(id)?.price ?? "") } : f));
                  }}
                >
                  {data.products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Sales channel">
                <SelectInput value={form.channel} onChange={(e) => setForm((f) => (f ? { ...f, channel: e.target.value as SalesChannel } : f))}>
                  {SALES_CHANNELS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Quantity">
                <TextInput type="number" min="1" step="1" value={form.quantity} onChange={(e) => setForm((f) => (f ? { ...f, quantity: e.target.value } : f))} />
              </Field>
              <Field label="Unit price (₹)">
                <TextInput type="number" min="0" step="any" value={form.unitPrice} onChange={(e) => setForm((f) => (f ? { ...f, unitPrice: e.target.value } : f))} />
              </Field>
              <Field label="Sales date">
                <TextInput type="date" max={today} value={form.date} onChange={(e) => setForm((f) => (f ? { ...f, date: e.target.value } : f))} />
              </Field>
              <div className="flex flex-col justify-end rounded-xl bg-secondary/70 px-4 py-2">
                <span className="text-xs text-muted-foreground">Total amount</span>
                <span className="font-display text-xl font-semibold">{money(formTotal)}</span>
              </div>
            </div>
            <FormError message={error} />
            <FormActions onCancel={() => setForm(null)} submitLabel="Save sale" />
          </form>
        )}
      </Modal>
    </>
  );
}
