import { describe, expect, it } from "vitest";

import type { Batch, Material, Product, Sale, WasteRecord } from "@/data/types";
import {
  availableStock,
  consumeMaterials,
  finishedStock,
  materialShortages,
  materialsNeeded,
  recommendProduction,
  stockOutError,
  stockStatus,
} from "@/utils/stock";

const bun: Product = {
  id: "p1",
  name: "Bun",
  category: "Bread",
  price: 8,
  cost: 4.5,
  shelfLifeDays: 2,
  minLevel: 40,
  recipeNotes: "",
  recipe: [{ materialId: "m1", quantity: 0.05 }],
};
const maida: Material = {
  id: "m1",
  name: "Maida",
  unit: "kg",
  quantity: 10,
  minLevel: 5,
  unitCost: 42,
  supplier: "",
  supplierPhone: "",
};
const batch = (id: string, quantity: number, status: Batch["status"]): Batch => ({
  id,
  batchNo: id,
  productId: "p1",
  date: "2026-12-14",
  quantity,
  materialsUsed: materialsNeeded(bun.recipe, quantity),
  workerIds: ["w1"],
  labour: 0,
  other: 0,
  status,
});
const sale = (quantity: number, date = "2026-12-14"): Sale => ({
  id: `s${quantity}${date}`,
  date,
  customer: "Walk-in",
  productId: "p1",
  quantity,
  unitPrice: 8,
  channel: "Direct Customer",
});
const waste = (quantity: number): WasteRecord => ({
  id: `x${quantity}`,
  date: "2026-12-14",
  productId: "p1",
  quantity,
  kind: "Waste",
  expiryDate: "",
  reason: "Burnt",
  loss: 0,
});

describe("finished stock", () => {
  it("available stock = produced - sold - wasted", () => {
    expect(availableStock(200, 150, 10)).toBe(40);
  });

  it("counts only completed batches as produced", () => {
    const stock = finishedStock(
      [bun],
      [batch("a", 200, "Completed"), batch("b", 100, "In Progress"), batch("c", 50, "Planned")],
      [sale(150)],
      [waste(10)],
    );
    expect(stock["p1"]).toEqual({ produced: 200, sold: 150, wasted: 10, available: 40 });
  });

  it("labels stock as in stock, low or out", () => {
    expect(stockStatus(41, 40)).toBe("In Stock");
    expect(stockStatus(40, 40)).toBe("Low Stock");
    expect(stockStatus(0, 40)).toBe("Out of Stock");
  });
});

describe("stock validation", () => {
  it("blocks a sale larger than the available stock", () => {
    expect(stockOutError("Bun", 40, 41)).toMatch(/Only 40 Bun in stock/);
    expect(stockOutError("Bun", 40, 40)).toBeNull();
    expect(stockOutError("Bun", 40, 0)).toMatch(/more than zero/);
  });

  it("calculates recipe materials and reports a shortage", () => {
    const needed = materialsNeeded(bun.recipe, 240);
    expect(needed).toEqual([{ materialId: "m1", quantity: 12 }]);
    expect(materialShortages([maida], needed)).toEqual([
      { materialId: "m1", name: "Maida", unit: "kg", needed: 12, available: 10 },
    ]);
    expect(materialShortages([maida], materialsNeeded(bun.recipe, 200))).toEqual([]);
  });

  it("completing production reduces raw material and never goes negative", () => {
    expect(consumeMaterials([maida], materialsNeeded(bun.recipe, 100))[0]?.quantity).toBe(5);
    expect(consumeMaterials([maida], materialsNeeded(bun.recipe, 400))[0]?.quantity).toBe(0);
  });
});

describe("smart production recommendation", () => {
  it("suggests average daily sales plus a buffer, less stock still fresh", () => {
    // 70 sold on each of the last 7 days: average 70, steady trend, +10% = 77.
    const sales = [1, 2, 3, 4, 5, 6, 7].map((d) =>
      sale(70, `2026-12-${String(15 - d).padStart(2, "0")}`),
    );
    const noStock = { p1: { produced: 0, sold: 0, wasted: 0, available: 0 } };
    expect(recommendProduction([bun], sales, noStock, "2026-12-15")[0]?.suggested).toBe(80);

    const someStock = { p1: { produced: 0, sold: 0, wasted: 0, available: 30 } };
    expect(recommendProduction([bun], sales, someStock, "2026-12-15")[0]?.suggested).toBe(50);
  });
});
