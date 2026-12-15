import { useStore } from "@/context/StoreContext";
import { money, monthLabel, num } from "@/utils/format";
import { expiryLabel, stockStatus } from "@/utils/stock";

export interface Alert {
  id: string;
  tone: "warning" | "danger";
  title: string;
  detail: string;
}

/** Notifications built from live stock, expiry and salary data. */
export function useAlerts(): Alert[] {
  const { data, stock, expiry, session } = useStore();
  const { settings } = data;
  const alerts: Alert[] = [];

  if (settings.notifyLowStock) {
    for (const m of data.materials) {
      const status = stockStatus(m.quantity, m.minLevel);
      if (status === "In Stock") continue;
      alerts.push({
        id: `m-${m.id}`,
        tone: status === "Out of Stock" ? "danger" : "warning",
        title: `${m.name}: ${status.toLowerCase()}`,
        detail: `${num(m.quantity)} ${m.unit} left, minimum is ${num(m.minLevel)} ${m.unit}`,
      });
    }
    for (const p of data.products) {
      const available = stock[p.id]?.available ?? 0;
      const status = stockStatus(available, p.minLevel);
      if (status === "In Stock") continue;
      alerts.push({
        id: `p-${p.id}`,
        tone: status === "Out of Stock" ? "danger" : "warning",
        title: `${p.name}: ${status.toLowerCase()}`,
        detail: `${num(available)} ready to sell, minimum is ${num(p.minLevel)}`,
      });
    }
  }

  if (settings.notifyExpiry) {
    for (const e of expiry) {
      const product = data.products.find((p) => p.id === e.productId);
      alerts.push({
        id: `e-${e.batchId}`,
        tone: e.daysLeft <= 0 ? "danger" : "warning",
        title: `${product?.name ?? "Product"}: ${expiryLabel(e.daysLeft).toLowerCase()}`,
        detail: `${num(e.quantity)} from batch ${e.batchNo}`,
      });
    }
  }

  if (settings.notifySalary && session?.role === "admin") {
    const pending = data.salaries.filter((s) => s.status === "Pending");
    if (pending.length > 0) {
      const total = pending.reduce((sum, s) => sum + s.amount, 0);
      const months = [...new Set(pending.map((s) => monthLabel(s.month)))].join(", ");
      alerts.push({
        id: "salary",
        tone: "warning",
        title: `${pending.length} salary payment${pending.length === 1 ? "" : "s"} pending`,
        detail: `${money(total)} due for ${months}`,
      });
    }
  }

  return alerts;
}
