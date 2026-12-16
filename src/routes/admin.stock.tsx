import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Boxes, PackagePlus, Wheat } from "lucide-react";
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
import type { Material, Product } from "@/data/types";
import { formatDate, monthKey, num, qty } from "@/utils/format";
import { pageHead } from "@/utils/head";
import { stockMovements, stockStatus, type Movement } from "@/utils/stock";

export const Route = createFileRoute("/admin/stock")({
  head: () =>
    pageHead("Stock Management", "Raw material and finished product stock, stock in and stock out, low stock alerts and the full movement history."),
  component: StockPage,
});

const tabs = ["Raw Materials", "Finished Products", "Movement History"] as const;

function StockPage() {
  const { data, today, stock, addStockIn } = useStore();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Raw Materials");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [form, setForm] = useState<{ materialId: string; quantity: string; date: string; note: string } | null>(null);
  const [error, setError] = useState("");

  const movements = stockMovements(data);
  const thisMonth = movements.filter((m) => monthKey(m.date) === monthKey(today));
  const lowMaterials = data.materials.filter((m) => stockStatus(m.quantity, m.minLevel) !== "In Stock");
  const lowProducts = data.products.filter((p) => stockStatus(stock[p.id]?.available ?? 0, p.minLevel) !== "In Stock");
  const match = (text: string) => text.toLowerCase().includes(search.toLowerCase());

  const openStockIn = (materialId = data.materials[0]?.id ?? "") => {
    setError("");
    setForm({ materialId, quantity: "", date: today, note: "" });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const result = addStockIn({ materialId: form.materialId, quantity: toNumber(form.quantity), date: form.date, note: form.note.trim() });
    if (!result.ok) return setError(result.error);
    const m = data.materials.find((x) => x.id === form.materialId);
    toast.success(`${form.quantity} ${m?.unit ?? ""} of ${m?.name ?? "material"} added to stock.`);
    setForm(null);
  };

  const materialColumns: Column<Material>[] = [
    { header: "Raw material", cell: (m) => <span className="font-semibold">{m.name}</span> },
    { header: "Available", align: "right", cell: (m) => `${num(m.quantity)} ${m.unit}` },
    { header: "Minimum level", align: "right", cell: (m) => `${num(m.minLevel)} ${m.unit}` },
    { header: "Status", cell: (m) => <StatusBadge status={stockStatus(m.quantity, m.minLevel)} /> },
    {
      header: "Actions",
      align: "right",
      cell: (m) => (
        <Button variant="outline" size="sm" onClick={() => openStockIn(m.id)}>
          <ArrowDownToLine /> Stock in
        </Button>
      ),
    },
  ];

  const productColumns: Column<Product>[] = [
    { header: "Finished product", cell: (p) => <span className="font-semibold">{p.name}</span> },
    { header: "Stock in (produced)", align: "right", cell: (p) => num(stock[p.id]?.produced ?? 0) },
    { header: "Stock out (sold + wasted)", align: "right", cell: (p) => num((stock[p.id]?.sold ?? 0) + (stock[p.id]?.wasted ?? 0)) },
    { header: "Available", align: "right", cell: (p) => <span className="font-semibold">{num(stock[p.id]?.available ?? 0)}</span> },
    { header: "Minimum level", align: "right", cell: (p) => num(p.minLevel) },
    { header: "Status", cell: (p) => <StatusBadge status={stockStatus(stock[p.id]?.available ?? 0, p.minLevel)} /> },
  ];

  const movementColumns: Column<Movement>[] = [
    { header: "Date", cell: (m) => formatDate(m.date) },
    {
      header: "Item",
      cell: (m) => (
        <div>
          <p className="font-semibold">{m.item}</p>
          <p className="text-xs text-muted-foreground">{m.kind}</p>
        </div>
      ),
    },
    { header: "Movement", cell: (m) => <StatusBadge status={m.type} /> },
    { header: "Quantity", align: "right", cell: (m) => `${m.type === "Stock In" ? "+" : "−"}${qty(m.quantity)} ${m.unit}` },
    { header: "Details", cell: (m) => m.source },
  ];

  const statusOptions = ["All", "In Stock", "Low Stock", "Out of Stock"];
  const movementOptions = ["All", "Stock In", "Stock Out"];

  return (
    <>
      <PageHeader title="Stock Management" subtitle="One view of what came in, what went out and what is left.">
        <Button onClick={() => openStockIn()}>
          <PackagePlus /> Stock In
        </Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Raw materials" value={String(data.materials.length)} hint={`${lowMaterials.length} below minimum`} icon={Wheat} />
        <StatCard label="Finished products" value={num(data.products.reduce((s, p) => s + Math.max(0, stock[p.id]?.available ?? 0), 0))} hint="Pieces ready to sell" icon={Boxes} tone="chocolate" />
        <StatCard label="Low stock alerts" value={String(lowMaterials.length + lowProducts.length)} hint={[...lowMaterials, ...lowProducts].map((x) => x.name).join(", ") || "Everything is above minimum"} icon={AlertTriangle} tone="warning" />
        <StatCard label="Movements this month" value={String(thisMonth.length)} hint={`${thisMonth.filter((m) => m.type === "Stock In").length} in, ${thisMonth.filter((m) => m.type === "Stock Out").length} out`} icon={ArrowUpFromLine} tone="success" />
      </div>

      <Segmented options={tabs} value={tab} onChange={(t) => { setTab(t); setFilter("All"); }} label="Stock views" />

      <Panel>
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Search item" />
          <SelectInput aria-label="Filter" value={filter} onChange={(e) => setFilter(e.target.value)} className="sm:w-44">
            {(tab === "Movement History" ? movementOptions : statusOptions).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectInput>
        </Toolbar>
        {tab === "Raw Materials" && (
          <DataTable
            columns={materialColumns}
            rows={data.materials.filter((m) => match(m.name) && (filter === "All" || stockStatus(m.quantity, m.minLevel) === filter))}
            rowKey={(m) => m.id}
            empty="No raw materials match your search."
            pageSize={10}
          />
        )}
        {tab === "Finished Products" && (
          <DataTable
            columns={productColumns}
            rows={data.products.filter((p) => match(p.name) && (filter === "All" || stockStatus(stock[p.id]?.available ?? 0, p.minLevel) === filter))}
            rowKey={(p) => p.id}
            empty="No finished products match your search."
            pageSize={10}
          />
        )}
        {tab === "Movement History" && (
          <DataTable
            columns={movementColumns}
            rows={movements.filter((m) => match(`${m.item} ${m.source}`) && (filter === "All" || m.type === filter))}
            rowKey={(m) => m.id}
            empty="No stock movements match your search."
            pageSize={12}
          />
        )}
      </Panel>

      <Modal open={form !== null} onClose={() => setForm(null)} title="Stock In" description="Record raw materials received from a supplier.">
        {form && (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Raw material" className="sm:col-span-2">
                <SelectInput value={form.materialId} onChange={(e) => setForm((f) => (f ? { ...f, materialId: e.target.value } : f))}>
                  {data.materials.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} ({num(m.quantity)} {m.unit} in stock)</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Quantity received">
                <TextInput type="number" min="0" step="any" value={form.quantity} onChange={(e) => setForm((f) => (f ? { ...f, quantity: e.target.value } : f))} />
              </Field>
              <Field label="Date">
                <TextInput type="date" value={form.date} onChange={(e) => setForm((f) => (f ? { ...f, date: e.target.value } : f))} />
              </Field>
              <Field label="Note" className="sm:col-span-2">
                <TextInput value={form.note} onChange={(e) => setForm((f) => (f ? { ...f, note: e.target.value } : f))} placeholder="e.g. Weekly delivery" />
              </Field>
            </div>
            <FormError message={error} />
            <FormActions onCancel={() => setForm(null)} submitLabel="Add to stock" />
          </form>
        )}
      </Modal>
    </>
  );
}
