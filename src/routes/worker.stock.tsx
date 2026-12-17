import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Boxes, Wheat } from "lucide-react";

import { DataTable, PageHeader, Panel, SearchBox, Segmented, StatCard, StatusBadge, Toolbar, type Column } from "@/components/common";
import { useStore } from "@/context/StoreContext";
import type { Material, Product } from "@/data/types";
import { num } from "@/utils/format";
import { pageHead } from "@/utils/head";
import { stockStatus } from "@/utils/stock";

export const Route = createFileRoute("/worker/stock")({
  head: () => pageHead("Stock View", "Available finished products and raw materials with low stock information."),
  component: StockView,
});

const tabs = ["Finished Products", "Raw Materials"] as const;

function StockView() {
  const { data, stock } = useStore();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Finished Products");
  const [search, setSearch] = useState("");
  const available = (id: string) => stock[id]?.available ?? 0;
  const lowProducts = data.products.filter((p) => stockStatus(available(p.id), p.minLevel) !== "In Stock");
  const lowMaterials = data.materials.filter((m) => stockStatus(m.quantity, m.minLevel) !== "In Stock");
  const match = (name: string) => name.toLowerCase().includes(search.toLowerCase());

  const productColumns: Column<Product>[] = [
    { header: "Finished product", cell: (p) => <span className="font-semibold">{p.name}</span> },
    { header: "Category", cell: (p) => p.category },
    { header: "Available", align: "right", cell: (p) => num(available(p.id)) },
    { header: "Minimum level", align: "right", cell: (p) => num(p.minLevel) },
    { header: "Status", cell: (p) => <StatusBadge status={stockStatus(available(p.id), p.minLevel)} /> },
  ];
  const materialColumns: Column<Material>[] = [
    { header: "Raw material", cell: (m) => <span className="font-semibold">{m.name}</span> },
    { header: "Available", align: "right", cell: (m) => `${num(m.quantity)} ${m.unit}` },
    { header: "Minimum level", align: "right", cell: (m) => `${num(m.minLevel)} ${m.unit}` },
    { header: "Status", cell: (m) => <StatusBadge status={stockStatus(m.quantity, m.minLevel)} /> },
  ];

  return (
    <>
      <PageHeader title="Stock View" subtitle="View only. Ask the manager to add or correct stock." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Finished products" value={num(data.products.reduce((s, p) => s + Math.max(0, available(p.id)), 0))} hint="Pieces ready to sell" icon={Boxes} tone="chocolate" />
        <StatCard label="Raw materials" value={String(data.materials.length)} icon={Wheat} />
        <StatCard label="Low stock" value={String(lowProducts.length + lowMaterials.length)} hint={[...lowMaterials, ...lowProducts].map((x) => x.name).join(", ") || "Everything is above minimum"} icon={AlertTriangle} tone="warning" />
      </div>
      <Segmented options={tabs} value={tab} onChange={setTab} label="Stock views" />
      <Panel>
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Search item" />
        </Toolbar>
        {tab === "Finished Products" ? (
          <DataTable columns={productColumns} rows={data.products.filter((p) => match(p.name))} rowKey={(p) => p.id} empty="No finished products match your search." pageSize={10} />
        ) : (
          <DataTable columns={materialColumns} rows={data.materials.filter((m) => match(m.name))} rowKey={(m) => m.id} empty="No raw materials match your search." pageSize={10} />
        )}
      </Panel>
    </>
  );
}
