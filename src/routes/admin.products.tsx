import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Cookie, IndianRupee, Pencil, Percent, Plus, Timer, Trash2, X } from "lucide-react";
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
  TextInput,
  Toolbar,
  controlClass,
  toNumber,
  type Column,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { useStore } from "@/context/StoreContext";
import { PRODUCT_CATEGORIES } from "@/data/seed";
import type { Product } from "@/data/types";
import { money, qty } from "@/utils/format";
import { pageHead } from "@/utils/head";
import { materialCost, materialsNeeded } from "@/utils/stock";

export const Route = createFileRoute("/admin/products")({
  head: () =>
    pageHead("Recipe & Product Management", "Bakery products with selling price, production cost, shelf life and the raw materials each recipe needs."),
  component: ProductsPage,
});

interface ProductForm {
  id: string;
  name: string;
  category: string;
  price: string;
  cost: string;
  shelfLifeDays: string;
  minLevel: string;
  recipeNotes: string;
  recipe: { materialId: string; quantity: string }[];
}

const blank: ProductForm = {
  id: "",
  name: "",
  category: PRODUCT_CATEGORIES[0] ?? "Bread",
  price: "",
  cost: "",
  shelfLifeDays: "2",
  minLevel: "10",
  recipeNotes: "",
  recipe: [{ materialId: "", quantity: "" }],
};

const margin = (p: Product) => (p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0);

function ProductsPage() {
  const { data, saveProduct, deleteProduct } = useStore();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [form, setForm] = useState<ProductForm | null>(null);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<Product | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [units, setUnits] = useState("100");

  const viewing = data.products.find((p) => p.id === viewingId) ?? null;
  const material = (id: string) => data.materials.find((m) => m.id === id);
  const categories = [...new Set([...PRODUCT_CATEGORIES, ...data.products.map((p) => p.category)])];
  const rows = data.products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) && (category === "All" || p.category === category),
  );
  const avgMargin =
    data.products.length > 0 ? data.products.reduce((s, p) => s + margin(p), 0) / data.products.length : 0;
  const best = [...data.products].sort((a, b) => margin(b) - margin(a))[0];

  const openEdit = (p: Product) => {
    setError("");
    setForm({
      id: p.id,
      name: p.name,
      category: p.category,
      price: String(p.price),
      cost: String(p.cost),
      shelfLifeDays: String(p.shelfLifeDays),
      minLevel: String(p.minLevel),
      recipeNotes: p.recipeNotes,
      recipe: p.recipe.map((r) => ({ materialId: r.materialId, quantity: String(r.quantity) })),
    });
  };

  const set = (key: Exclude<keyof ProductForm, "recipe">) => (e: { target: { value: string } }) =>
    setForm((f) => (f ? { ...f, [key]: e.target.value } : f));
  const setRow = (index: number, patch: Partial<{ materialId: string; quantity: string }>) =>
    setForm((f) => (f ? { ...f, recipe: f.recipe.map((r, i) => (i === index ? { ...r, ...patch } : r)) } : f));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const result = saveProduct({
      id: form.id,
      name: form.name,
      category: form.category,
      price: toNumber(form.price),
      cost: toNumber(form.cost),
      shelfLifeDays: toNumber(form.shelfLifeDays),
      minLevel: toNumber(form.minLevel),
      recipeNotes: form.recipeNotes.trim(),
      recipe: form.recipe
        .filter((r) => r.materialId || r.quantity.trim())
        .map((r) => ({ materialId: r.materialId, quantity: toNumber(r.quantity) })),
    });
    if (!result.ok) return setError(result.error);
    toast.success(form.id ? `${form.name} updated.` : `${form.name} added.`);
    setForm(null);
  };

  const columns: Column<Product>[] = [
    {
      header: "Product",
      cell: (p) => (
        <div>
          <p className="font-semibold">{p.name}</p>
          <p className="text-xs text-muted-foreground">{p.category}</p>
        </div>
      ),
    },
    { header: "Selling price", align: "right", cell: (p) => money(p.price) },
    { header: "Production cost", align: "right", cell: (p) => `₹${qty(p.cost)}` },
    {
      header: "Profit margin",
      align: "right",
      cell: (p) => (
        <span className={margin(p) >= 35 ? "font-semibold text-success" : "font-semibold text-warning"}>
          {margin(p).toFixed(1)}%
        </span>
      ),
    },
    { header: "Shelf life", align: "right", cell: (p) => `${p.shelfLifeDays} day${p.shelfLifeDays === 1 ? "" : "s"}` },
    { header: "Ingredients", align: "right", cell: (p) => String(p.recipe.length) },
    {
      header: "Actions",
      align: "right",
      cell: (p) => (
        <div className="flex justify-end gap-1">
          <Button variant="outline" size="sm" onClick={() => { setUnits("100"); setViewingId(p.id); }}>
            <BookOpen /> Recipe
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Edit ${p.name}`} onClick={() => openEdit(p)}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon" aria-label={`Delete ${p.name}`} onClick={() => setRemoving(p)}>
            <Trash2 className="text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  const batchUnits = Math.max(0, Math.floor(toNumber(units) || 0));
  const needed = viewing ? materialsNeeded(viewing.recipe, batchUnits) : [];

  return (
    <>
      <PageHeader title="Recipe & Product Management" subtitle="Every bakery item with its price, cost, shelf life and recipe.">
        <Button onClick={() => { setError(""); setForm(blank); }}>
          <Plus /> Add Product
        </Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Products" value={String(data.products.length)} icon={Cookie} />
        <StatCard label="Categories" value={String(new Set(data.products.map((p) => p.category)).size)} icon={BookOpen} tone="chocolate" />
        <StatCard label="Average margin" value={`${avgMargin.toFixed(1)}%`} icon={Percent} tone="success" />
        <StatCard label="Best margin" value={best ? best.name : "—"} hint={best ? `${margin(best).toFixed(1)}% profit on each sale` : ""} icon={IndianRupee} tone="orange" />
      </div>

      <Panel>
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Search product" />
          <SelectInput aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)} className="sm:w-44">
            {["All", ...categories].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </SelectInput>
        </Toolbar>
        <DataTable columns={columns} rows={rows} rowKey={(p) => p.id} empty="No products match your search." pageSize={10} />
      </Panel>

      <Modal
        open={viewing !== null}
        onClose={() => setViewingId(null)}
        title={viewing ? `${viewing.name} recipe` : "Recipe"}
        description="Raw materials for one piece, and for the batch size you enter."
        wide
      >
        {viewing && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-secondary/70 p-3">
                <p className="text-xs text-muted-foreground">Material cost per piece</p>
                <p className="font-display text-lg font-semibold">₹{qty(materialCost(data.materials, viewing.recipe))}</p>
              </div>
              <div className="rounded-xl bg-secondary/70 p-3">
                <p className="text-xs text-muted-foreground">Profit per piece</p>
                <p className="font-display text-lg font-semibold">₹{qty(viewing.price - viewing.cost)}</p>
              </div>
              <div className="rounded-xl bg-secondary/70 p-3">
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><Timer className="size-3.5" /> Shelf life</p>
                <p className="font-display text-lg font-semibold">{viewing.shelfLifeDays} day{viewing.shelfLifeDays === 1 ? "" : "s"}</p>
              </div>
            </div>
            {viewing.recipeNotes && <p className="rounded-xl border border-border p-3 text-sm">{viewing.recipeNotes}</p>}
            <Field label="Batch size (pieces)" className="max-w-48">
              <TextInput type="number" min="1" step="1" value={units} onChange={(e) => setUnits(e.target.value)} />
            </Field>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="bg-secondary/70 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2">Raw material</th>
                    <th scope="col" className="px-3 py-2 text-right">Per piece</th>
                    <th scope="col" className="px-3 py-2 text-right">For {batchUnits} pieces</th>
                    <th scope="col" className="px-3 py-2 text-right">In stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {viewing.recipe.length === 0 && (
                    <tr><td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">No raw materials added to this recipe yet.</td></tr>
                  )}
                  {viewing.recipe.map((r, i) => {
                    const m = material(r.materialId);
                    const need = needed[i]?.quantity ?? 0;
                    const short = need > (m?.quantity ?? 0);
                    return (
                      <tr key={r.materialId}>
                        <td className="px-3 py-2 font-medium">{m?.name ?? "Removed material"}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{qty(r.quantity)} {m?.unit}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{qty(need)} {m?.unit}</td>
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
        )}
      </Modal>

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.id ? "Edit Product" : "Add Product"}
        description="Set the price, cost and shelf life, then list the raw materials for one piece."
        wide
      >
        {form && (
          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Product name">
                <TextInput value={form.name} onChange={set("name")} placeholder="e.g. Sweet Bun" />
              </Field>
              <Field label="Category">
                <SelectInput value={form.category} onChange={set("category")}>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Selling price (₹)">
                <TextInput type="number" min="0" step="any" value={form.price} onChange={set("price")} />
              </Field>
              <Field
                label="Production cost (₹)"
                hint={
                  toNumber(form.price) > 0 && Number.isFinite(toNumber(form.cost))
                    ? `Profit margin: ${(((toNumber(form.price) - toNumber(form.cost)) / toNumber(form.price)) * 100).toFixed(1)}%`
                    : "Cost to make one piece"
                }
              >
                <TextInput type="number" min="0" step="any" value={form.cost} onChange={set("cost")} />
              </Field>
              <Field label="Shelf life (days)">
                <TextInput type="number" min="1" step="1" value={form.shelfLifeDays} onChange={set("shelfLifeDays")} />
              </Field>
              <Field label="Minimum stock level">
                <TextInput type="number" min="0" step="1" value={form.minLevel} onChange={set("minLevel")} />
              </Field>
              <Field label="Recipe details" className="sm:col-span-2">
                <textarea
                  value={form.recipeNotes}
                  onChange={set("recipeNotes")}
                  rows={2}
                  className={`${controlClass} h-auto py-2`}
                  placeholder="Mixing, proofing and baking steps"
                />
              </Field>
            </div>

            <fieldset className="rounded-xl border border-border p-3">
              <legend className="px-1 text-sm font-medium">Required raw materials (for one piece)</legend>
              <div className="space-y-2">
                {form.recipe.map((row, i) => (
                  <div key={i} className="grid grid-cols-[minmax(0,1fr)_6.5rem_auto] items-center gap-2">
                    <SelectInput aria-label={`Material ${i + 1}`} value={row.materialId} onChange={(e) => setRow(i, { materialId: e.target.value })}>
                      <option value="">Choose material</option>
                      {data.materials.map((m) => (
                        <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                      ))}
                    </SelectInput>
                    <TextInput
                      aria-label={`Quantity of material ${i + 1}`}
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Qty"
                      value={row.quantity}
                      onChange={(e) => setRow(i, { quantity: e.target.value })}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove material ${i + 1}`}
                      onClick={() => setForm((f) => (f ? { ...f, recipe: f.recipe.filter((_, x) => x !== i) } : f))}
                    >
                      <X />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => setForm((f) => (f ? { ...f, recipe: [...f.recipe, { materialId: "", quantity: "" }] } : f))}
              >
                <Plus /> Add raw material
              </Button>
            </fieldset>

            <FormError message={error} />
            <FormActions onCancel={() => setForm(null)} submitLabel={form.id ? "Save changes" : "Add product"} />
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={removing !== null}
        title="Delete product?"
        message={`${removing?.name ?? "This product"} and its recipe will be removed.`}
        confirmLabel="Delete"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          const result = deleteProduct(removing.id);
          if (result.ok) toast.success(`${removing.name} deleted.`);
          else toast.error(result.error);
          setRemoving(null);
        }}
      />
    </>
  );
}
