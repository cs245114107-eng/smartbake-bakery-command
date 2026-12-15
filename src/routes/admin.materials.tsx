import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, IndianRupee, Pencil, Plus, Trash2, Truck, Wheat } from "lucide-react";
import { toast } from "sonner";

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
import type { Material } from "@/data/types";
import { money, num } from "@/utils/format";
import { pageHead } from "@/utils/head";
import { stockStatus } from "@/utils/stock";

export const Route = createFileRoute("/admin/materials")({
  head: () =>
    pageHead("Raw Material Management", "Manage maida, sugar, butter and other raw materials, suppliers and low stock alerts."),
  component: MaterialsPage,
});

const blank = { id: "", name: "", unit: "kg", quantity: "", minLevel: "", unitCost: "", supplier: "", supplierPhone: "" };

function MaterialsPage() {
  const { data, saveMaterial, deleteMaterial } = useStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [form, setForm] = useState<typeof blank | null>(null);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<Material | null>(null);

  const rows = data.materials.filter((m) => {
    const text = `${m.name} ${m.supplier}`.toLowerCase();
    const status = stockStatus(m.quantity, m.minLevel);
    return text.includes(search.toLowerCase()) && (filter === "All" || status === filter);
  });
  const low = data.materials.filter((m) => stockStatus(m.quantity, m.minLevel) !== "In Stock");
  const suppliers = new Set(data.materials.map((m) => m.supplier)).size;

  const openEdit = (m: Material) => {
    setError("");
    setForm({
      id: m.id,
      name: m.name,
      unit: m.unit,
      quantity: String(m.quantity),
      minLevel: String(m.minLevel),
      unitCost: String(m.unitCost),
      supplier: m.supplier,
      supplierPhone: m.supplierPhone,
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const result = saveMaterial({
      ...form,
      quantity: toNumber(form.quantity),
      minLevel: toNumber(form.minLevel),
      unitCost: toNumber(form.unitCost),
    });
    if (!result.ok) return setError(result.error);
    toast.success(form.id ? `${form.name} updated.` : `${form.name} added.`);
    setForm(null);
  };

  const set = (key: keyof typeof blank) => (e: { target: { value: string } }) =>
    setForm((f) => (f ? { ...f, [key]: e.target.value } : f));

  const columns: Column<Material>[] = [
    { header: "Material", cell: (m) => <span className="font-semibold">{m.name}</span> },
    {
      header: "Supplier",
      cell: (m) => (
        <div>
          <p>{m.supplier || "—"}</p>
          <p className="text-xs text-muted-foreground">{m.supplierPhone}</p>
        </div>
      ),
    },
    { header: "Available", align: "right", cell: (m) => `${num(m.quantity)} ${m.unit}` },
    { header: "Minimum", align: "right", cell: (m) => `${num(m.minLevel)} ${m.unit}` },
    { header: "Unit cost", align: "right", cell: (m) => `${money(m.unitCost)} / ${m.unit}` },
    { header: "Status", cell: (m) => <StatusBadge status={stockStatus(m.quantity, m.minLevel)} /> },
    {
      header: "Actions",
      align: "right",
      cell: (m) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" aria-label={`Edit ${m.name}`} onClick={() => openEdit(m)}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Delete ${m.name}`} onClick={() => setRemoving(m)}>
            <Trash2 className="text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Raw Material Management" subtitle="Everything that goes into the dough, with suppliers and minimum levels.">
        <Button onClick={() => { setError(""); setForm(blank); }}>
          <Plus /> Add Material
        </Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Materials" value={String(data.materials.length)} icon={Wheat} />
        <StatCard label="Stock value" value={money(data.materials.reduce((s, m) => s + m.quantity * m.unitCost, 0))} icon={IndianRupee} tone="success" />
        <StatCard label="Low stock alerts" value={String(low.length)} hint={low.map((m) => m.name).join(", ") || "All above minimum"} icon={AlertTriangle} tone="warning" />
        <StatCard label="Suppliers" value={String(suppliers)} icon={Truck} tone="chocolate" />
      </div>

      <Panel>
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Search material or supplier" />
          <SelectInput aria-label="Filter by stock status" value={filter} onChange={(e) => setFilter(e.target.value)} className="sm:w-44">
            {["All", "In Stock", "Low Stock", "Out of Stock"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </SelectInput>
        </Toolbar>
        <DataTable columns={columns} rows={rows} rowKey={(m) => m.id} empty="No raw materials match your search." pageSize={10} />
      </Panel>

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.id ? "Edit Material" : "Add Material"}
        description="Set the stock on hand, the minimum level for alerts and the supplier."
      >
        {form && (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Material name">
                <TextInput value={form.name} onChange={set("name")} placeholder="e.g. Maida" />
              </Field>
              <Field label="Unit">
                <SelectInput value={form.unit} onChange={set("unit")}>
                  {["kg", "L", "pcs", "g", "ml"].map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Available quantity">
                <TextInput type="number" min="0" step="any" value={form.quantity} onChange={set("quantity")} />
              </Field>
              <Field label="Minimum stock level">
                <TextInput type="number" min="0" step="any" value={form.minLevel} onChange={set("minLevel")} />
              </Field>
              <Field label="Unit cost (₹)">
                <TextInput type="number" min="0" step="any" value={form.unitCost} onChange={set("unitCost")} />
              </Field>
              <Field label="Supplier name">
                <TextInput value={form.supplier} onChange={set("supplier")} />
              </Field>
              <Field label="Supplier contact" className="sm:col-span-2">
                <TextInput value={form.supplierPhone} onChange={set("supplierPhone")} />
              </Field>
            </div>
            <FormError message={error} />
            <FormActions onCancel={() => setForm(null)} submitLabel={form.id ? "Save changes" : "Add material"} />
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={removing !== null}
        title="Delete material?"
        message={`${removing?.name ?? "This material"} will be removed from the raw material list.`}
        confirmLabel="Delete"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          const result = deleteMaterial(removing.id);
          if (result.ok) toast.success(`${removing.name} deleted.`);
          else toast.error(result.error);
          setRemoving(null);
        }}
      />
    </>
  );
}
