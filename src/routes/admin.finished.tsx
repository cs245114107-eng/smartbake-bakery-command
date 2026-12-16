import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Boxes, Cookie, ShoppingBag, Trash2 } from "lucide-react";

import {
  DataTable,
  PageHeader,
  Panel,
  SearchBox,
  SelectInput,
  StatCard,
  StatusBadge,
  Toolbar,
  type Column,
} from "@/components/common";
import { useStore } from "@/context/StoreContext";
import type { Product } from "@/data/types";
import { formatDate, money, num } from "@/utils/format";
import { pageHead } from "@/utils/head";
import { expiryLabel, stockStatus } from "@/utils/stock";

export const Route = createFileRoute("/admin/finished")({
  head: () =>
    pageHead("Finished Product Management", "Product-wise finished stock: produced, sold, wasted and available quantities with stock status."),
  component: FinishedPage,
});

function FinishedPage() {
  const { data, stock, expiry } = useStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const row = (id: string) => stock[id] ?? { produced: 0, sold: 0, wasted: 0, available: 0 };
  const rows = data.products.filter((p) => {
    const status = stockStatus(row(p.id).available, p.minLevel);
    return p.name.toLowerCase().includes(search.toLowerCase()) && (filter === "All" || status === filter);
  });
  const total = (key: "produced" | "sold" | "wasted" | "available") =>
    data.products.reduce((sum, p) => sum + row(p.id)[key], 0);
  const value = data.products.reduce((sum, p) => sum + Math.max(0, row(p.id).available) * p.price, 0);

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
    { header: "Total produced", align: "right", cell: (p) => num(row(p.id).produced) },
    { header: "Total sold", align: "right", cell: (p) => num(row(p.id).sold) },
    { header: "Total wasted", align: "right", cell: (p) => num(row(p.id).wasted) },
    { header: "Available", align: "right", cell: (p) => <span className="font-semibold">{num(row(p.id).available)}</span> },
    { header: "Minimum", align: "right", cell: (p) => num(p.minLevel) },
    { header: "Stock status", cell: (p) => <StatusBadge status={stockStatus(row(p.id).available, p.minLevel)} /> },
  ];

  return (
    <>
      <PageHeader title="Finished Product Management" subtitle="Available stock = produced − sold − wasted, for every product." />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total produced" value={num(total("produced"))} icon={Cookie} />
        <StatCard label="Total sold" value={num(total("sold"))} icon={ShoppingBag} tone="success" />
        <StatCard label="Total wasted" value={num(total("wasted"))} icon={Trash2} tone="danger" />
        <StatCard label="Available now" value={num(total("available"))} hint={`Worth ${money(value)} at selling price`} icon={Boxes} tone="chocolate" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Product-wise stock">
          <Toolbar>
            <SearchBox value={search} onChange={setSearch} placeholder="Search product" />
            <SelectInput aria-label="Filter by stock status" value={filter} onChange={(e) => setFilter(e.target.value)} className="sm:w-44">
              {["All", "In Stock", "Low Stock", "Out of Stock"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectInput>
          </Toolbar>
          <DataTable columns={columns} rows={rows} rowKey={(p) => p.id} empty="No products match your search." pageSize={10} />
        </Panel>

        <Panel title="Expiry watch" subtitle="Stock that has expired or expires within a day.">
          {expiry.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nothing is close to expiry.</p>
          ) : (
            <ul className="space-y-2">
              {expiry.map((e) => (
                <li key={e.batchId} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border border-border p-3 text-sm">
                  <AlertTriangle className={`mt-0.5 size-4 shrink-0 ${e.daysLeft <= 0 ? "text-destructive" : "text-warning"}`} />
                  <div className="min-w-0">
                    <p className="font-semibold">{data.products.find((p) => p.id === e.productId)?.name ?? "Product"} · {num(e.quantity)} pcs</p>
                    <p className="text-xs text-muted-foreground">{expiryLabel(e.daysLeft)} ({formatDate(e.expiryDate)}) · batch {e.batchNo}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
