// Pure stock rules. Every screen reads stock through these functions, so
// production, sales and waste always agree with each other.
import type {
  Batch,
  Material,
  Product,
  RecipeItem,
  Sale,
  StockStatus,
  WasteRecord,
} from "@/data/types";
import { addDays, diffDays } from "./format";

export interface FinishedStock {
  produced: number;
  sold: number;
  wasted: number;
  available: number;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** Available Stock = Produced Quantity - Sold Quantity - Wasted Quantity. */
export function availableStock(produced: number, sold: number, wasted: number): number {
  return produced - sold - wasted;
}

export function finishedStock(
  products: Product[],
  batches: Batch[],
  sales: Sale[],
  waste: WasteRecord[],
): Record<string, FinishedStock> {
  const out: Record<string, FinishedStock> = {};
  for (const p of products) out[p.id] = { produced: 0, sold: 0, wasted: 0, available: 0 };
  for (const b of batches) {
    const row = out[b.productId];
    if (row && b.status === "Completed") row.produced += b.quantity;
  }
  for (const s of sales) {
    const row = out[s.productId];
    if (row) row.sold += s.quantity;
  }
  for (const w of waste) {
    const row = out[w.productId];
    if (row) row.wasted += w.quantity;
  }
  for (const row of Object.values(out)) {
    row.available = availableStock(row.produced, row.sold, row.wasted);
  }
  return out;
}

export function stockStatus(available: number, minLevel: number): StockStatus {
  if (available <= 0) return "Out of Stock";
  if (available <= minLevel) return "Low Stock";
  return "In Stock";
}

/** Recipe-based material calculation for a production quantity. */
export function materialsNeeded(recipe: RecipeItem[], quantity: number): RecipeItem[] {
  return recipe.map((r) => ({ materialId: r.materialId, quantity: round(r.quantity * quantity) }));
}

export interface Shortage {
  materialId: string;
  name: string;
  unit: string;
  needed: number;
  available: number;
}

export function materialShortages(materials: Material[], needed: RecipeItem[]): Shortage[] {
  const shortages: Shortage[] = [];
  for (const n of needed) {
    const m = materials.find((x) => x.id === n.materialId);
    const available = m?.quantity ?? 0;
    if (n.quantity > available + 1e-9) {
      shortages.push({
        materialId: n.materialId,
        name: m?.name ?? "Unknown material",
        unit: m?.unit ?? "",
        needed: n.quantity,
        available,
      });
    }
  }
  return shortages;
}

export function consumeMaterials(materials: Material[], used: RecipeItem[]): Material[] {
  return materials.map((m) => {
    const u = used.find((x) => x.materialId === m.id);
    return u ? { ...m, quantity: Math.max(0, round(m.quantity - u.quantity)) } : m;
  });
}

/** Returns a warning message when a sale or waste entry would make stock negative. */
export function stockOutError(productName: string, available: number, quantity: number) {
  if (!Number.isFinite(quantity) || quantity <= 0) return "Quantity must be more than zero.";
  if (quantity > available) {
    return `Only ${Math.max(0, available)} ${productName} in stock. You cannot take out ${quantity}.`;
  }
  return null;
}

export function materialCost(materials: Material[], items: RecipeItem[]): number {
  return items.reduce((sum, r) => {
    const m = materials.find((x) => x.id === r.materialId);
    return sum + r.quantity * (m?.unitCost ?? 0);
  }, 0);
}

export function batchCost(materials: Material[], batch: Batch): number {
  return materialCost(materials, batch.materialsUsed) + batch.labour + batch.other;
}

export interface Recommendation {
  productId: string;
  avgDaily: number;
  trend: number;
  carryOver: number;
  suggested: number;
  reason: string;
}

/**
 * Smart Production Recommendation: next-day quantity from the last 7 days of sales.
 * target = average daily sales x recent trend x 10% safety buffer, minus stock
 * that will still be fresh tomorrow, rounded up to a batch of 5.
 */
export function recommendProduction(
  products: Product[],
  sales: Sale[],
  stock: Record<string, FinishedStock>,
  today: string,
): Recommendation[] {
  const from = addDays(today, -7);
  const recentFrom = addDays(today, -3);
  return products.map((p) => {
    let week = 0;
    let recent = 0;
    for (const s of sales) {
      if (s.productId !== p.id || s.date >= today) continue;
      if (s.date >= from) week += s.quantity;
      if (s.date >= recentFrom) recent += s.quantity;
    }
    const avgDaily = week / 7;
    const recentAvg = recent / 3;
    const trend = avgDaily > 0 ? Math.min(1.25, Math.max(0.85, recentAvg / avgDaily)) : 1;
    const available = Math.max(0, stock[p.id]?.available ?? 0);
    const carryOver = p.shelfLifeDays >= 2 ? available : 0;
    const target = avgDaily * trend * 1.1;
    const suggested = Math.max(0, Math.ceil((target - carryOver) / 5) * 5);
    const direction =
      trend > 1.03 ? "demand is rising" : trend < 0.97 ? "demand is easing" : "demand is steady";
    const reason =
      avgDaily === 0
        ? "No sales in the last 7 days"
        : `Sells about ${Math.round(avgDaily)} a day, ${direction}${
            carryOver > 0 ? `, ${carryOver} still fresh in stock` : ""
          }`;
    return { productId: p.id, avgDaily, trend, carryOver, suggested, reason };
  });
}

export interface ExpiryAlert {
  batchId: string;
  batchNo: string;
  productId: string;
  quantity: number;
  expiryDate: string;
  daysLeft: number;
}

/**
 * Expiry monitoring. Stock is assumed to sell oldest first, so whatever is
 * still available belongs to the newest completed batches.
 */
export function expiryAlerts(
  products: Product[],
  batches: Batch[],
  stock: Record<string, FinishedStock>,
  today: string,
): ExpiryAlert[] {
  const alerts: ExpiryAlert[] = [];
  for (const p of products) {
    let remaining = stock[p.id]?.available ?? 0;
    const done = batches
      .filter((b) => b.productId === p.id && b.status === "Completed")
      .sort((a, b) => (a.date < b.date ? 1 : -1));
    for (const b of done) {
      if (remaining <= 0) break;
      const quantity = Math.min(remaining, b.quantity);
      remaining -= quantity;
      const expiryDate = addDays(b.date, p.shelfLifeDays);
      const daysLeft = diffDays(expiryDate, today);
      const soon = daysLeft <= 0 || (daysLeft === 1 && p.shelfLifeDays > 1);
      if (soon) {
        alerts.push({ batchId: b.id, batchNo: b.batchNo, productId: p.id, quantity, expiryDate, daysLeft });
      }
    }
  }
  return alerts.sort((a, b) => a.daysLeft - b.daysLeft);
}

export function expiryLabel(daysLeft: number): string {
  if (daysLeft < 0) return `Expired ${-daysLeft} day${daysLeft === -1 ? "" : "s"} ago`;
  if (daysLeft === 0) return "Expires today";
  return "Expires tomorrow";
}

/** Next free batch number for a date, e.g. B-261215-03. */
export function nextBatchNo(batches: Batch[], date: string): string {
  const prefix = `B-${date.slice(2).replace(/-/g, "")}-`;
  let n = batches.filter((b) => b.batchNo.startsWith(prefix)).length + 1;
  while (batches.some((b) => b.batchNo === `${prefix}${String(n).padStart(2, "0")}`)) n += 1;
  return `${prefix}${String(n).padStart(2, "0")}`;
}

export interface Movement {
  id: string;
  date: string;
  item: string;
  kind: "Raw Material" | "Finished Product";
  type: "Stock In" | "Stock Out";
  quantity: number;
  unit: string;
  source: string;
}

/** Stock movement history, newest first, built from the records that changed stock. */
export function stockMovements(data: {
  materials: Material[];
  products: Product[];
  batches: Batch[];
  sales: Sale[];
  waste: WasteRecord[];
  stockIns: { id: string; date: string; materialId: string; quantity: number; note: string }[];
}): Movement[] {
  const material = (id: string) => data.materials.find((m) => m.id === id);
  const productName = (id: string) => data.products.find((p) => p.id === id)?.name ?? "Removed product";
  const out: Movement[] = [];
  for (const s of data.stockIns) {
    const m = material(s.materialId);
    out.push({ id: s.id, date: s.date, item: m?.name ?? "Removed material", kind: "Raw Material", type: "Stock In", quantity: s.quantity, unit: m?.unit ?? "", source: s.note || "Supplier delivery" });
  }
  for (const b of data.batches) {
    if (b.status !== "Completed") continue;
    out.push({ id: `${b.id}-in`, date: b.date, item: productName(b.productId), kind: "Finished Product", type: "Stock In", quantity: b.quantity, unit: "pcs", source: `Production batch ${b.batchNo}` });
    for (const u of b.materialsUsed) {
      const m = material(u.materialId);
      out.push({ id: `${b.id}-${u.materialId}`, date: b.date, item: m?.name ?? "Removed material", kind: "Raw Material", type: "Stock Out", quantity: u.quantity, unit: m?.unit ?? "", source: `Used in batch ${b.batchNo}` });
    }
  }
  for (const s of data.sales) {
    out.push({ id: s.id, date: s.date, item: productName(s.productId), kind: "Finished Product", type: "Stock Out", quantity: s.quantity, unit: "pcs", source: `${s.channel} sale to ${s.customer}` });
  }
  for (const w of data.waste) {
    out.push({ id: w.id, date: w.date, item: productName(w.productId), kind: "Finished Product", type: "Stock Out", quantity: w.quantity, unit: "pcs", source: `${w.kind}: ${w.reason}` });
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
