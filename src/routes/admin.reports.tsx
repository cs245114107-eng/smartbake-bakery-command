import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";

import { BarTrend, type ChartPoint } from "@/components/Charts";
import { DataTable, Field, PageHeader, Panel, SearchBox, SelectInput, TextInput, type Column } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useStore } from "@/context/StoreContext";
import { downloadCSV } from "@/utils/csv";
import { addDays, formatDate, money, monthKey, monthLabel, num, shortDate } from "@/utils/format";
import { pageHead } from "@/utils/head";
import { batchCost, materialCost, stockStatus } from "@/utils/stock";

export const Route = createFileRoute("/admin/reports")({
  head: () =>
    pageHead("Reports & Analysis", "Production, sales, stock, waste, worker and salary reports with date filters, charts, printing and CSV export."),
  component: ReportsPage,
});

const REPORTS = [
  "Daily Production",
  "Monthly Production",
  "Sales",
  "Raw Material Stock",
  "Finished Product Stock",
  "Waste and Expiry",
  "Worker Details",
  "Salary Expenses",
  "Best-Selling Products",
  "Production Expenses",
] as const;
type ReportName = (typeof REPORTS)[number];

type Cell = string | number;
type Kind = "text" | "num" | "money" | "date";
interface Col {
  header: string;
  kind: Kind;
}
interface Report {
  columns: Col[];
  rows: Cell[][];
  chart: ChartPoint[];
  chartName: string;
  chartMoney: boolean;
  /** False when the report shows current stock or staff, which has no date. */
  dated: boolean;
  summary: string;
}

const col = (header: string, kind: Kind = "text"): Col => ({ header, kind });

const show = (value: Cell, kind: Kind) =>
  kind === "money" ? money(Number(value)) : kind === "num" ? num(Number(value)) : kind === "date" ? formatDate(String(value)) : String(value);

/** Adds up values per day and returns them oldest first for a chart. */
function byDay(items: { date: string; value: number }[]): ChartPoint[] {
  const totals = new Map<string, number>();
  for (const i of items) totals.set(i.date, (totals.get(i.date) ?? 0) + i.value);
  return [...totals.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, value]) => ({ label: shortDate(date), value: Math.round(value) }));
}

function ReportsPage() {
  const { data, today, stock } = useStore();
  const [name, setName] = useState<ReportName>("Daily Production");
  const [from, setFrom] = useState(addDays(today, -29));
  const [to, setTo] = useState(today);
  const [search, setSearch] = useState("");

  const inRange = (date: string) => (!from || date >= from) && (!to || date <= to);
  const product = (id: string) => data.products.find((p) => p.id === id)?.name ?? "Removed product";
  const sumOf = (rows: Cell[][], index: number) => rows.reduce((s, r) => s + Number(r[index] ?? 0), 0);

  const build = (): Report => {
    switch (name) {
      case "Daily Production": {
        const done = data.batches.filter((b) => b.status === "Completed" && inRange(b.date));
        const dates = [...new Set(done.map((b) => b.date))].sort().reverse();
        const rows = dates.map((d) => {
          const list = done.filter((b) => b.date === d);
          return [d, list.length, list.reduce((s, b) => s + b.quantity, 0), Math.round(list.reduce((s, b) => s + batchCost(data.materials, b), 0))];
        });
        return {
          columns: [col("Date", "date"), col("Batches completed", "num"), col("Pieces produced", "num"), col("Production cost", "money")],
          rows,
          chart: byDay(done.map((b) => ({ date: b.date, value: b.quantity }))),
          chartName: "Pieces produced",
          chartMoney: false,
          dated: true,
          summary: `${num(sumOf(rows, 2))} pieces produced`,
        };
      }
      case "Monthly Production": {
        const pieces = new Map<string, number>();
        const revenue = new Map<string, number>();
        for (const m of data.monthlyHistory) {
          pieces.set(m.month, m.production);
          revenue.set(m.month, m.revenue);
        }
        for (const b of data.batches) {
          if (b.status === "Completed") pieces.set(monthKey(b.date), (pieces.get(monthKey(b.date)) ?? 0) + b.quantity);
        }
        for (const s of data.sales) {
          revenue.set(monthKey(s.date), (revenue.get(monthKey(s.date)) ?? 0) + s.quantity * s.unitPrice);
        }
        const months = [...pieces.keys()].sort();
        const rows = [...months].reverse().map((m) => [monthLabel(m, true), pieces.get(m) ?? 0, Math.round(revenue.get(m) ?? 0)]);
        return {
          columns: [col("Month"), col("Pieces produced", "num"), col("Sales revenue", "money")],
          rows,
          chart: months.map((m) => ({ label: monthLabel(m), value: pieces.get(m) ?? 0 })),
          chartName: "Pieces produced",
          chartMoney: false,
          dated: false,
          summary: `${months.length} months`,
        };
      }
      case "Sales": {
        const list = data.sales.filter((s) => inRange(s.date)).sort((a, b) => (a.date < b.date ? 1 : -1));
        const rows = list.map((s) => [s.date, s.customer, product(s.productId), s.channel, s.quantity, s.unitPrice, s.quantity * s.unitPrice]);
        return {
          columns: [col("Date", "date"), col("Customer"), col("Product"), col("Channel"), col("Quantity", "num"), col("Unit price", "money"), col("Amount", "money")],
          rows,
          chart: byDay(list.map((s) => ({ date: s.date, value: s.quantity * s.unitPrice }))),
          chartName: "Revenue",
          chartMoney: true,
          dated: true,
          summary: `${money(sumOf(rows, 6))} revenue`,
        };
      }
      case "Raw Material Stock": {
        const rows = data.materials.map((m) => [m.name, m.unit, m.quantity, m.minLevel, m.unitCost, Math.round(m.quantity * m.unitCost), stockStatus(m.quantity, m.minLevel), m.supplier]);
        return {
          columns: [col("Material"), col("Unit"), col("Available", "num"), col("Minimum", "num"), col("Unit cost", "money"), col("Stock value", "money"), col("Status"), col("Supplier")],
          rows,
          chart: data.materials.map((m) => ({ label: m.name, value: Math.round(m.quantity * m.unitCost) })),
          chartName: "Stock value",
          chartMoney: true,
          dated: false,
          summary: `${money(sumOf(rows, 5))} stock value`,
        };
      }
      case "Finished Product Stock": {
        const rows = data.products.map((p) => {
          const s = stock[p.id];
          return [p.name, p.category, s?.produced ?? 0, s?.sold ?? 0, s?.wasted ?? 0, s?.available ?? 0, stockStatus(s?.available ?? 0, p.minLevel)];
        });
        return {
          columns: [col("Product"), col("Category"), col("Produced", "num"), col("Sold", "num"), col("Wasted", "num"), col("Available", "num"), col("Status")],
          rows,
          chart: data.products.map((p) => ({ label: p.name, value: stock[p.id]?.available ?? 0 })),
          chartName: "Available",
          chartMoney: false,
          dated: false,
          summary: `${num(sumOf(rows, 5))} pieces available`,
        };
      }
      case "Waste and Expiry": {
        const list = data.waste.filter((w) => inRange(w.date)).sort((a, b) => (a.date < b.date ? 1 : -1));
        const rows = list.map((w) => [w.date, product(w.productId), w.kind, w.quantity, w.reason, w.loss]);
        return {
          columns: [col("Date", "date"), col("Product"), col("Type"), col("Quantity", "num"), col("Reason"), col("Estimated loss", "money")],
          rows,
          chart: byDay(list.map((w) => ({ date: w.date, value: w.quantity }))),
          chartName: "Pieces wasted",
          chartMoney: false,
          dated: true,
          summary: `${num(sumOf(rows, 3))} pieces, ${money(sumOf(rows, 5))} loss`,
        };
      }
      case "Worker Details": {
        const rows = data.workers.map((w) => [w.code, w.name, w.designation, w.phone, w.joinDate, w.salary]);
        return {
          columns: [col("Worker ID"), col("Name"), col("Designation"), col("Contact"), col("Joined", "date"), col("Monthly salary", "money")],
          rows,
          chart: data.workers.map((w) => ({ label: w.name.split(" ")[0] ?? w.name, value: w.salary })),
          chartName: "Monthly salary",
          chartMoney: true,
          dated: false,
          summary: `${data.workers.length} workers, ${money(sumOf(rows, 5))} payroll`,
        };
      }
      case "Salary Expenses": {
        const list = data.salaries
          .filter((s) => (!from || s.month >= monthKey(from)) && (!to || s.month <= monthKey(to)))
          .sort((a, b) => (a.month < b.month ? 1 : -1));
        const worker = (id: string) => data.workers.find((w) => w.id === id)?.name ?? "Former worker";
        const rows = list.map((s) => [monthLabel(s.month, true), worker(s.workerId), s.amount, s.status, s.paidOn, s.method || "—"]);
        const months = [...new Set(list.map((s) => s.month))].sort();
        return {
          columns: [col("Month"), col("Worker"), col("Amount", "money"), col("Status"), col("Payment date", "date"), col("Method")],
          rows,
          chart: months.map((m) => ({ label: monthLabel(m), value: list.filter((s) => s.month === m).reduce((t, s) => t + s.amount, 0) })),
          chartName: "Salary expense",
          chartMoney: true,
          dated: true,
          summary: `${money(sumOf(rows, 2))} salary expense`,
        };
      }
      case "Best-Selling Products": {
        const list = data.sales.filter((s) => inRange(s.date));
        const totalUnits = list.reduce((s, x) => s + x.quantity, 0);
        const ranked = data.products
          .map((p) => {
            const sold = list.filter((s) => s.productId === p.id);
            return { name: p.name, units: sold.reduce((s, x) => s + x.quantity, 0), revenue: sold.reduce((s, x) => s + x.quantity * x.unitPrice, 0) };
          })
          .sort((a, b) => b.units - a.units);
        const rows = ranked.map((r, i) => [i + 1, r.name, r.units, Math.round(r.revenue), `${totalUnits > 0 ? ((r.units / totalUnits) * 100).toFixed(1) : "0.0"}%`]);
        return {
          columns: [col("Rank", "num"), col("Product"), col("Units sold", "num"), col("Revenue", "money"), col("Share of units")],
          rows,
          chart: ranked.map((r) => ({ label: r.name, value: r.units })),
          chartName: "Units sold",
          chartMoney: false,
          dated: true,
          summary: `${num(totalUnits)} units sold`,
        };
      }
      case "Production Expenses": {
        const list = data.batches.filter((b) => inRange(b.date)).sort((a, b) => (a.date < b.date ? 1 : -1));
        const rows = list.map((b) => {
          const materials = Math.round(materialCost(data.materials, b.materialsUsed));
          return [b.date, b.batchNo, product(b.productId), b.quantity, materials, b.labour, b.other, materials + b.labour + b.other];
        });
        return {
          columns: [col("Date", "date"), col("Batch"), col("Product"), col("Quantity", "num"), col("Materials", "money"), col("Labour", "money"), col("Other", "money"), col("Total cost", "money")],
          rows,
          chart: byDay(list.map((b) => ({ date: b.date, value: batchCost(data.materials, b) }))),
          chartName: "Production cost",
          chartMoney: true,
          dated: true,
          summary: `${money(sumOf(rows, 7))} production expenses`,
        };
      }
    }
  };

  const report = build();
  const rows = report.rows.filter((r) =>
    r.some((cell, i) => show(cell, report.columns[i]?.kind ?? "text").toLowerCase().includes(search.toLowerCase())),
  );
  const keyed = rows.map((cells, index) => ({ key: String(index), cells }));
  const columns: Column<{ key: string; cells: Cell[] }>[] = report.columns.map((c, i) => {
    const cell = (row: { cells: Cell[] }) => show(row.cells[i] ?? "", c.kind);
    return c.kind === "num" || c.kind === "money" ? { header: c.header, cell, align: "right" as const } : { header: c.header, cell };
  });
  const range = report.dated ? `${formatDate(from)} to ${formatDate(to)}` : "Current position";

  const exportCsv = () => {
    if (rows.length === 0) {
      toast.error("There are no rows to export.");
      return;
    }
    downloadCSV(`smartbake-${name.toLowerCase().replace(/[^a-z]+/g, "-")}-${today}.csv`, [report.columns.map((c) => c.header), ...rows]);
    toast.success(`${name} report exported (${rows.length} rows).`);
  };

  return (
    <>
      <PageHeader title="Reports & Analysis" subtitle="Pick a report, set the dates, then print it or export it as CSV.">
        <Button variant="outline" onClick={() => window.print()}>
          <Printer /> Print
        </Button>
        <Button onClick={exportCsv}>
          <Download /> Export CSV
        </Button>
      </PageHeader>

      <Panel className="no-print mb-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Report">
            <SelectInput value={name} onChange={(e) => { setName(e.target.value as ReportName); setSearch(""); }}>
              {REPORTS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </SelectInput>
          </Field>
          <Field label="From date">
            <TextInput type="date" value={from} max={to} disabled={!report.dated} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To date">
            <TextInput type="date" value={to} min={from} disabled={!report.dated} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Field label="Search">
            <SearchBox value={search} onChange={setSearch} placeholder="Search this report" />
          </Field>
        </div>
        {!report.dated && <p className="mt-3 text-xs text-muted-foreground">This report shows the current position, so the dates do not apply.</p>}
      </Panel>

      <div className="mb-4 hidden print:block">
        <h2 className="text-xl font-semibold">{data.settings.bakeryName}: {name} Report</h2>
        <p className="text-sm">{range} · {report.summary}</p>
      </div>

      <Panel title={`${name} chart`} subtitle={range} className="mb-6">
        {report.chart.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">No data for these dates.</p>
        ) : (
          <BarTrend data={report.chart} name={report.chartName} format={report.chartMoney ? money : num} height={240} />
        )}
      </Panel>

      <Panel title={`${name} report`} subtitle={`${rows.length} row${rows.length === 1 ? "" : "s"} · ${report.summary}`}>
        <div className="print:hidden">
          <DataTable key={name} columns={columns} rows={keyed} rowKey={(r) => r.key} empty="No records for these dates." pageSize={12} />
        </div>
        <table className="hidden w-full text-left text-xs print:table">
          <thead>
            <tr>
              {report.columns.map((c) => (
                <th key={c.header} scope="col" className="border-b border-border px-2 py-1.5">{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, index) => (
              <tr key={index}>
                {report.columns.map((c, i) => (
                  <td key={c.header} className="border-b border-border px-2 py-1">{show(r[i] ?? "", c.kind)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
