import { Link, createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  Cookie,
  Flame,
  IndianRupee,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  Wheat,
} from "lucide-react";
import { toast } from "sonner";

import { BatchProgress } from "@/components/BatchProgress";
import { AreaTrend, BarTrend } from "@/components/Charts";
import { PageHeader, Panel, StatCard, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useStore } from "@/context/StoreContext";
import { addDays, formatDate, money, monthKey, monthLabel, num, shortDay } from "@/utils/format";
import { pageHead } from "@/utils/head";
import { expiryLabel, nextBatchNo, stockStatus } from "@/utils/stock";

export const Route = createFileRoute("/admin/")({
  head: () =>
    pageHead("Dashboard", "Today's bakery production, sales, stock alerts and next-day production suggestions."),
  component: Dashboard,
});

function Dashboard() {
  const { data, today, stock, expiry, recommendations, addBatch } = useStore();
  const productName = (id: string) => data.products.find((p) => p.id === id)?.name ?? "Unknown";
  const tomorrow = addDays(today, 1);

  const todayBatches = data.batches.filter((b) => b.date === today);
  const todayProduced = todayBatches
    .filter((b) => b.status === "Completed")
    .reduce((sum, b) => sum + b.quantity, 0);
  const todaySales = data.sales.filter((s) => s.date === today);
  const todayRevenue = todaySales.reduce((sum, s) => sum + s.quantity * s.unitPrice, 0);
  const rawValue = data.materials.reduce((sum, m) => sum + m.quantity * m.unitCost, 0);
  const finishedUnits = data.products.reduce((sum, p) => sum + (stock[p.id]?.available ?? 0), 0);
  const pendingSalaries = data.salaries.filter((s) => s.status === "Pending");
  const month = monthKey(today);
  const monthWaste = data.waste.filter((w) => monthKey(w.date) === month);
  const lowMaterials = data.materials.filter((m) => stockStatus(m.quantity, m.minLevel) !== "In Stock");
  const lowProducts = data.products.filter(
    (p) => stockStatus(stock[p.id]?.available ?? 0, p.minLevel) !== "In Stock",
  );

  const weekly = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    const value = data.batches
      .filter((b) => b.date === date && b.status === "Completed")
      .reduce((sum, b) => sum + b.quantity, 0);
    return { label: shortDay(date), value };
  });

  const monthRevenue = data.sales
    .filter((s) => monthKey(s.date) === month)
    .reduce((sum, s) => sum + s.quantity * s.unitPrice, 0);
  const monthly = [
    ...data.monthlyHistory.map((m) => ({ label: monthLabel(m.month), value: m.revenue })),
    { label: monthLabel(month), value: Math.round(monthRevenue) },
  ];

  const weekStart = addDays(today, -6);
  const best = data.products
    .map((p) => {
      const sold = data.sales.filter((s) => s.productId === p.id && s.date >= weekStart);
      return {
        id: p.id,
        name: p.name,
        units: sold.reduce((sum, s) => sum + s.quantity, 0),
        revenue: sold.reduce((sum, s) => sum + s.quantity * s.unitPrice, 0),
      };
    })
    .sort((a, b) => b.units - a.units)
    .slice(0, 5);
  const bestMax = Math.max(1, ...best.map((b) => b.units));

  const planTomorrow = (productId: string, quantity: number) => {
    const last = data.batches.find((b) => b.productId === productId);
    const firstWorker = data.workers[0]?.id;
    const result = addBatch({
      batchNo: nextBatchNo(data.batches, tomorrow),
      productId,
      date: tomorrow,
      quantity,
      workerIds: last?.workerIds ?? (firstWorker ? [firstWorker] : []),
      labour: last?.labour ?? 0,
      other: last?.other ?? 0,
    });
    if (result.ok) toast.success(`${quantity} ${productName(productId)} planned for tomorrow.`);
    else toast.error(result.error);
  };

  return (
    <>
      <PageHeader
        title={`Good day, ${data.settings.managerName.split(" ")[0] || "Manager"}`}
        subtitle={`Here is how ${data.settings.bakeryName} is doing today.`}
      >
        <Button asChild>
          <Link to="/admin/production">
            <Flame /> New production
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/admin/sales">
            <IndianRupee /> Record sale
          </Link>
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Today's Production" value={`${num(todayProduced)} units`} hint={`${todayBatches.length} batches scheduled today`} icon={Flame} />
        <StatCard label="Today's Sales" value={money(todayRevenue)} hint={`${num(todaySales.reduce((s, x) => s + x.quantity, 0))} units sold`} icon={IndianRupee} tone="success" />
        <StatCard label="Raw Material Stock" value={money(rawValue)} hint={`${data.materials.length} materials in store`} icon={Wheat} tone="chocolate" />
        <StatCard label="Finished Product Stock" value={`${num(finishedUnits)} units`} hint={`${data.products.length} products`} icon={Cookie} />
        <StatCard label="Total Workers" value={String(data.workers.length)} hint="On the bakery team" icon={Users} tone="chocolate" />
        <StatCard label="Pending Salaries" value={money(pendingSalaries.reduce((s, x) => s + x.amount, 0))} hint={`${pendingSalaries.length} payments to make`} icon={Wallet} tone="warning" />
        <StatCard label="Waste Quantity" value={`${num(monthWaste.reduce((s, w) => s + w.quantity, 0))} units`} hint={`${money(monthWaste.reduce((s, w) => s + w.loss, 0))} lost this month`} icon={Trash2} tone="danger" />
        <StatCard label="Low Stock Alerts" value={String(lowMaterials.length + lowProducts.length)} hint={`${lowMaterials.length} materials, ${lowProducts.length} products`} icon={AlertTriangle} tone="warning" />
      </div>

      <Panel
        className="mt-6 border-orange/40"
        title="Smart Production Recommendation"
        subtitle={`What to bake on ${formatDate(tomorrow)}, based on the last 7 days of sales, the recent trend and stock that will still be fresh.`}
        action={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange/15 px-3 py-1 text-xs font-semibold text-orange">
            <Sparkles className="size-3.5" /> Next-day plan
          </span>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {recommendations.map((r) => {
            const planned = data.batches.some((b) => b.productId === r.productId && b.date === tomorrow);
            return (
              <div key={r.productId} className="flex flex-col rounded-2xl border border-border bg-background p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{productName(r.productId)}</p>
                  <span className="text-xs text-muted-foreground">
                    {r.trend > 1.03 ? "▲ rising" : r.trend < 0.97 ? "▼ easing" : "● steady"}
                  </span>
                </div>
                <p className="mt-1 font-display text-3xl font-semibold text-orange">{num(r.suggested)}</p>
                <p className="mt-1 flex-1 text-xs text-muted-foreground">{r.reason}</p>
                {planned ? (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                    <Check className="size-3.5" /> Planned for tomorrow
                  </p>
                ) : r.suggested > 0 ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="mt-3"
                    onClick={() => planTomorrow(r.productId, r.suggested)}
                    aria-label={`Plan ${productName(r.productId)} for tomorrow`}
                  >
                    <CalendarPlus /> Plan batch
                  </Button>
                ) : (
                  <p className="mt-3 text-xs font-medium text-muted-foreground">Enough in stock</p>
                )}
              </div>
            );
          })}
        </div>
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Weekly Production" subtitle="Units baked in the last 7 days">
          <BarTrend data={weekly} name="Units produced" format={num} />
        </Panel>
        <Panel title="Monthly Sales" subtitle="Revenue for the last 6 months (this month so far)">
          <AreaTrend data={monthly} name="Revenue" format={money} />
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="Best-Selling Products" subtitle="Last 7 days">
          <ul className="space-y-3">
            {best.map((b, i) => (
              <li key={b.id}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium">
                    {i + 1}. {b.name}
                  </span>
                  <span className="text-muted-foreground">
                    {num(b.units)} · {money(b.revenue)}
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-secondary">
                  <div className="bg-gradient-warm h-2 rounded-full" style={{ width: `${(b.units / bestMax) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Today's Production Schedule" subtitle="Every batch on the floor today" className="lg:col-span-2">
          <ul className="divide-y divide-border">
            {todayBatches.length === 0 && (
              <li className="py-6 text-center text-sm text-muted-foreground">No batches scheduled for today.</li>
            )}
            {todayBatches.map((b) => (
              <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {productName(b.productId)} <span className="font-normal text-muted-foreground">× {num(b.quantity)}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">{b.batchNo}</p>
                </div>
                <div className="hidden sm:block">
                  <BatchProgress status={b.status} />
                </div>
                <StatusBadge status={b.status} />
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Recent Sales Transactions">
          <ul className="divide-y divide-border">
            {data.sales.slice(0, 6).map((s) => (
              <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {productName(s.productId)} × {num(s.quantity)}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {s.customer} · {s.channel} · {formatDate(s.date)}
                  </p>
                </div>
                <span className="font-semibold tabular-nums">{money(s.quantity * s.unitPrice)}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Recent Production Activities">
          <ul className="divide-y divide-border">
            {data.batches.filter((b) => b.date <= today).slice(0, 6).map((b) => (
              <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {productName(b.productId)} × {num(b.quantity)}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {b.batchNo} · {formatDate(b.date)}
                  </p>
                </div>
                <StatusBadge status={b.status} />
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel
          title="Raw Material Alerts"
          action={
            <Button asChild variant="link" size="sm">
              <Link to="/admin/stock">Open stock</Link>
            </Button>
          }
        >
          <ul className="space-y-2">
            {lowMaterials.length === 0 && (
              <li className="py-4 text-center text-sm text-muted-foreground">Every raw material is above its minimum level.</li>
            )}
            {lowMaterials.map((m) => (
              <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-warning/10 px-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{m.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {num(m.quantity)} {m.unit} left · minimum {num(m.minLevel)} {m.unit} · {m.supplier}
                  </p>
                </div>
                <StatusBadge status={stockStatus(m.quantity, m.minLevel)} />
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title="Expired Product Alerts"
          action={
            <Button asChild variant="link" size="sm">
              <Link to="/admin/waste">Record waste</Link>
            </Button>
          }
        >
          <ul className="space-y-2">
            {expiry.length === 0 && (
              <li className="py-4 text-center text-sm text-muted-foreground">Nothing in stock is close to expiry.</li>
            )}
            {expiry.map((e) => (
              <li key={e.batchId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-destructive/8 px-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    {productName(e.productId)} × {num(e.quantity)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Batch {e.batchNo} · best before {formatDate(e.expiryDate)}
                  </p>
                </div>
                <span className={e.daysLeft <= 0 ? "text-xs font-semibold text-destructive" : "text-xs font-semibold text-warning"}>
                  {expiryLabel(e.daysLeft)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
