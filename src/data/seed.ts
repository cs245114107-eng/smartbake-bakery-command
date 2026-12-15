// Realistic sample data for the prototype. Dates are generated relative to the
// day the data is created so the dashboard always has "today" to show.
import { addDays, addMonths, monthKey } from "@/utils/format";
import { materialsNeeded } from "@/utils/stock";
import type {
  BakeryData,
  Batch,
  BatchStatus,
  Material,
  Product,
  SalaryRecord,
  Sale,
  SalesChannel,
  StockIn,
  Task,
  WasteRecord,
  Worker,
} from "./types";

export const DEMO_CREDENTIALS = {
  admin: { username: "admin", password: "admin123" },
  worker: { username: "worker", password: "worker123" },
} as const;

/** The worker account that the demo "worker" login signs in as. */
export const DEMO_WORKER_ID = "w1";

export const PRODUCT_CATEGORIES = ["Bread", "Savoury", "Cake", "Biscuit", "Pastry"];
export const PAYMENT_METHODS = ["Bank Transfer", "UPI", "Cash", "Cheque"];
export const SALES_CHANNELS: SalesChannel[] = ["Direct Customer", "Shop Supply", "Bulk Order"];
export const WASTE_REASONS = [
  "Expired",
  "Burnt in oven",
  "Damaged in packing",
  "Unsold at closing",
  "Quality check failed",
  "Dropped / spilled",
];

// Small seeded generator so the sample data is the same on every fresh start.
function createRandom(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const materials: Material[] = [
  { id: "m1", name: "Maida", unit: "kg", quantity: 320, minLevel: 100, unitCost: 42, supplier: "Sri Lakshmi Flour Mills", supplierPhone: "98400 11223" },
  { id: "m2", name: "Sugar", unit: "kg", quantity: 70, minLevel: 25, unitCost: 46, supplier: "Annai Traders", supplierPhone: "98412 55410" },
  { id: "m3", name: "Yeast", unit: "kg", quantity: 6, minLevel: 2, unitCost: 380, supplier: "BakeWell Supplies", supplierPhone: "90031 77802" },
  { id: "m4", name: "Milk", unit: "L", quantity: 46, minLevel: 20, unitCost: 58, supplier: "Aavin Dairy Depot", supplierPhone: "94440 30915" },
  { id: "m5", name: "Butter", unit: "kg", quantity: 18, minLevel: 20, unitCost: 520, supplier: "Aavin Dairy Depot", supplierPhone: "94440 30915" },
  { id: "m6", name: "Eggs", unit: "pcs", quantity: 420, minLevel: 200, unitCost: 6.5, supplier: "Namakkal Egg Centre", supplierPhone: "97890 64120" },
  { id: "m7", name: "Cooking Oil", unit: "L", quantity: 32, minLevel: 10, unitCost: 135, supplier: "Annai Traders", supplierPhone: "98412 55410" },
  { id: "m8", name: "Cocoa Powder", unit: "kg", quantity: 3.2, minLevel: 4, unitCost: 640, supplier: "BakeWell Supplies", supplierPhone: "90031 77802" },
  { id: "m9", name: "Cream", unit: "kg", quantity: 14, minLevel: 8, unitCost: 290, supplier: "Aavin Dairy Depot", supplierPhone: "94440 30915" },
  { id: "m10", name: "Food Colour", unit: "L", quantity: 0.4, minLevel: 0.5, unitCost: 900, supplier: "BakeWell Supplies", supplierPhone: "90031 77802" },
];

const r = (materialId: string, quantity: number) => ({ materialId, quantity });

const products: Product[] = [
  { id: "p1", name: "Bun", category: "Bread", price: 8, cost: 4.5, shelfLifeDays: 2, minLevel: 40, recipeNotes: "Knead the dough for 12 minutes, proof for 45 minutes, bake at 190°C for 14 minutes.", recipe: [r("m1", 0.05), r("m2", 0.005), r("m3", 0.001), r("m4", 0.01), r("m5", 0.004)] },
  { id: "p2", name: "Bread", category: "Bread", price: 40, cost: 24, shelfLifeDays: 3, minLevel: 20, recipeNotes: "Double proof the dough, shape into loaf tins and bake at 200°C for 30 minutes. Slice after cooling.", recipe: [r("m1", 0.25), r("m2", 0.01), r("m3", 0.004), r("m4", 0.03), r("m5", 0.01)] },
  { id: "p3", name: "Veg Puff", category: "Savoury", price: 18, cost: 10, shelfLifeDays: 1, minLevel: 25, recipeNotes: "Laminate the pastry with butter, fill with spiced vegetable masala and bake at 210°C for 18 minutes.", recipe: [r("m1", 0.04), r("m5", 0.012), r("m7", 0.008)] },
  { id: "p4", name: "Egg Puff", category: "Savoury", price: 22, cost: 13, shelfLifeDays: 1, minLevel: 20, recipeNotes: "Laminated pastry with half a boiled egg and onion masala. Bake at 210°C for 18 minutes.", recipe: [r("m1", 0.04), r("m5", 0.012), r("m6", 0.5), r("m7", 0.008)] },
  { id: "p5", name: "Chocolate Cake", category: "Cake", price: 450, cost: 260, shelfLifeDays: 3, minLevel: 4, recipeNotes: "Bake the cocoa sponge at 170°C for 35 minutes, layer with whipped cream and finish with ganache.", recipe: [r("m1", 0.2), r("m2", 0.15), r("m4", 0.1), r("m5", 0.08), r("m6", 4), r("m8", 0.05), r("m9", 0.12), r("m10", 0.002)] },
  { id: "p6", name: "Cookies", category: "Biscuit", price: 6, cost: 3, shelfLifeDays: 15, minLevel: 60, recipeNotes: "Cream butter and sugar, fold in flour, pipe and bake at 175°C for 12 minutes.", recipe: [r("m1", 0.012), r("m2", 0.006), r("m5", 0.006), r("m6", 0.02), r("m8", 0.001)] },
  { id: "p7", name: "Donut", category: "Pastry", price: 30, cost: 16, shelfLifeDays: 2, minLevel: 15, recipeNotes: "Proof the rings for 40 minutes, fry at 175°C and glaze while warm.", recipe: [r("m1", 0.045), r("m2", 0.012), r("m3", 0.0015), r("m4", 0.02), r("m6", 0.1), r("m7", 0.02), r("m8", 0.002), r("m9", 0.01), r("m10", 0.001)] },
  { id: "p8", name: "Cream Roll", category: "Pastry", price: 20, cost: 11, shelfLifeDays: 2, minLevel: 15, recipeNotes: "Wrap pastry strips on cone moulds, bake at 200°C for 15 minutes and fill with sweet cream.", recipe: [r("m1", 0.03), r("m2", 0.01), r("m5", 0.005), r("m9", 0.025)] },
  { id: "p9", name: "Cupcake", category: "Cake", price: 25, cost: 13, shelfLifeDays: 3, minLevel: 20, recipeNotes: "Bake the vanilla batter at 175°C for 18 minutes and top with coloured cream swirls.", recipe: [r("m1", 0.03), r("m2", 0.02), r("m4", 0.015), r("m5", 0.012), r("m6", 0.25), r("m8", 0.004), r("m9", 0.015), r("m10", 0.001)] },
  { id: "p10", name: "Sweet Bun", category: "Bread", price: 12, cost: 6.5, shelfLifeDays: 2, minLevel: 30, recipeNotes: "Enriched dough with tutti frutti, proof for 50 minutes and bake at 185°C for 15 minutes.", recipe: [r("m1", 0.055), r("m2", 0.012), r("m3", 0.0012), r("m4", 0.012), r("m5", 0.005)] },
];

const dailyBase = [240, 120, 150, 130, 18, 300, 90, 80, 100, 160];

const workers: Worker[] = [
  { id: "w1", code: "W001", name: "Ravi Kumar", designation: "Head Baker", phone: "98765 43210", joinDate: "2021-06-14", salary: 22000 },
  { id: "w2", code: "W002", name: "Lakshmi Devi", designation: "Pastry Chef", phone: "98842 10573", joinDate: "2022-01-10", salary: 20000 },
  { id: "w3", code: "W003", name: "Arjun Nair", designation: "Oven Operator", phone: "97910 62284", joinDate: "2022-08-01", salary: 16000 },
  { id: "w4", code: "W004", name: "Meena Iyer", designation: "Packing Staff", phone: "90030 48817", joinDate: "2023-03-20", salary: 13000 },
  { id: "w5", code: "W005", name: "Suresh Babu", designation: "Dough Maker", phone: "96770 25936", joinDate: "2023-07-05", salary: 15000 },
  { id: "w6", code: "W006", name: "Fathima Begum", designation: "Cake Decorator", phone: "95000 71342", joinDate: "2024-02-12", salary: 18000 },
  { id: "w7", code: "W007", name: "Karthik Raj", designation: "Delivery & Sales", phone: "99400 86125", joinDate: "2024-09-02", salary: 14000 },
  { id: "w8", code: "W008", name: "Priya Menon", designation: "Store Keeper", phone: "93810 54790", joinDate: "2025-04-21", salary: 15500 },
];

const productionTeam = ["w1", "w2", "w3", "w5", "w6"];
const shops = ["Sri Krishna Stores", "Daily Needs Mart", "Annapoorna Tea Stall", "City Supermarket"];
const bulkBuyers = ["Sunrise School Canteen", "Grand Wedding Hall", "TechPark Cafeteria"];

const pick = <T,>(list: T[], index: number, fallback: T): T => list[index % list.length] ?? fallback;

export function createSeedData(today: string): BakeryData {
  const random = createRandom(20261215);
  const batches: Batch[] = [];
  const sales: Sale[] = [];
  const waste: WasteRecord[] = [];
  const tasks: Task[] = [];

  for (let daysAgo = 13; daysAgo >= 0; daysAgo--) {
    const date = addDays(today, -daysAgo);
    const stamp = date.slice(2).replace(/-/g, "");
    products.forEach((product, i) => {
      const base = dailyBase[i] ?? 50;
      const quantity = Math.max(5, Math.round((base * (0.85 + random() * 0.3)) / 5) * 5);
      const status: BatchStatus =
        daysAgo > 0 ? "Completed" : i < 5 ? "Completed" : i < 7 ? "In Progress" : "Planned";
      const batch: Batch = {
        id: `b-${stamp}-${i + 1}`,
        batchNo: `B-${stamp}-${String(i + 1).padStart(2, "0")}`,
        productId: product.id,
        date,
        quantity,
        materialsUsed: materialsNeeded(product.recipe, quantity),
        workerIds: [
          pick(productionTeam, i + daysAgo, "w1"),
          pick(productionTeam, i + daysAgo + 2, "w2"),
        ],
        labour: 150 + Math.round(random() * 5) * 50,
        other: 50 + Math.round(random() * 3) * 50,
        status,
      };
      batches.push(batch);

      if (daysAgo <= 1) {
        for (const workerId of batch.workerIds) {
          tasks.push({
            id: `t-${batch.id}-${workerId}`,
            workerId,
            batchId: batch.id,
            productId: product.id,
            quantity,
            date,
            status: status === "Planned" ? "Pending" : status,
          });
        }
      }

      if (status !== "Completed") return;

      // Share of the batch sold: a few products sell out, a few leave stock behind.
      let share = 0.9 + random() * 0.07;
      if (i === 6) share = 0.985 + random() * 0.012;
      if (i === 7) share = 0.965 + random() * 0.02;
      if ((i === 1 || i === 4 || i === 8) && daysAgo >= 1 && daysAgo <= 3) share = 0.72;
      if (daysAgo === 0) share = 0.35 + random() * 0.2;
      let toSell = Math.floor(quantity * share);

      let wasted = 0;
      if (daysAgo > 0 && random() < 0.3) {
        wasted = Math.max(1, Math.round(quantity * (0.01 + random() * 0.02)));
        toSell = Math.min(toSell, quantity - wasted);
        waste.push({
          id: `x-${batch.id}`,
          date,
          productId: product.id,
          quantity: wasted,
          kind: random() < 0.4 ? "Expired" : "Waste",
          expiryDate: addDays(date, product.shelfLifeDays),
          reason: pick(["Burnt in oven", "Damaged in packing", "Unsold at closing", "Quality check failed"], Math.floor(random() * 4), "Unsold at closing"),
          loss: Math.round(wasted * product.cost),
        });
      }
      const lastWaste = waste[waste.length - 1];
      if (lastWaste && lastWaste.id === `x-${batch.id}` && lastWaste.kind === "Expired") {
        lastWaste.reason = "Expired";
      }

      const bulkDay = random() < 0.25;
      const split: [SalesChannel, number, number][] = bulkDay
        ? [["Direct Customer", 0.4, 1], ["Shop Supply", 0.3, 0.9], ["Bulk Order", 0.3, 0.85]]
        : [["Direct Customer", 0.55, 1], ["Shop Supply", 0.45, 0.9]];
      let left = toSell;
      split.forEach(([channel, part, priceFactor], index) => {
        const q = index === split.length - 1 ? left : Math.floor(toSell * part);
        left -= q;
        if (q <= 0) return;
        const customer =
          channel === "Direct Customer"
            ? "Walk-in Customers"
            : channel === "Shop Supply"
              ? pick(shops, Math.floor(random() * shops.length), "Daily Needs Mart")
              : pick(bulkBuyers, Math.floor(random() * bulkBuyers.length), "TechPark Cafeteria");
        sales.push({
          id: `s-${batch.id}-${index}`,
          date,
          customer,
          productId: product.id,
          quantity: q,
          unitPrice: Math.round(product.price * priceFactor * 100) / 100,
          channel,
        });
      });
    });
  }

  const thisMonth = monthKey(today);
  const salaries: SalaryRecord[] = [];
  for (let back = 3; back >= 1; back--) {
    const month = addMonths(thisMonth, -back);
    const payDate = `${addMonths(month, 1)}-05`;
    workers.forEach((w, i) => {
      const pending = back === 1 && (i === 2 || i === 3 || i === 6 || payDate > today);
      salaries.push({
        id: `sal-${month}-${w.id}`,
        workerId: w.id,
        month,
        amount: w.salary,
        status: pending ? "Pending" : "Paid",
        paidOn: pending ? "" : payDate,
        method: pending ? "" : pick(["Bank Transfer", "UPI", "Bank Transfer", "Cash"], i, "Cash"),
      });
    });
  }

  const stockIns: StockIn[] = [
    { id: "in-1", date: addDays(today, -9), materialId: "m1", quantity: 500, note: "Monthly flour delivery" },
    { id: "in-2", date: addDays(today, -9), materialId: "m2", quantity: 100, note: "Monthly sugar delivery" },
    { id: "in-3", date: addDays(today, -6), materialId: "m6", quantity: 900, note: "Egg trays from Namakkal" },
    { id: "in-4", date: addDays(today, -4), materialId: "m5", quantity: 40, note: "Butter blocks" },
    { id: "in-5", date: addDays(today, -2), materialId: "m4", quantity: 60, note: "Fresh milk cans" },
    { id: "in-6", date: addDays(today, -1), materialId: "m9", quantity: 12, note: "Whipping cream" },
  ];

  const pastRevenue = [842000, 876500, 915200, 889400, 951800];
  const pastProduction = [39800, 40900, 42600, 41500, 43900];
  const monthlyHistory = pastRevenue.map((revenue, i) => ({
    month: addMonths(thisMonth, i - pastRevenue.length),
    revenue,
    production: pastProduction[i] ?? 40000,
  }));

  return {
    materials: materials.map((m) => ({ ...m })),
    products: products.map((p) => ({ ...p, recipe: p.recipe.map((x) => ({ ...x })) })),
    batches: batches.reverse(),
    workers: workers.map((w) => ({ ...w })),
    salaries: salaries.reverse(),
    sales: sales.reverse(),
    waste: waste.reverse(),
    stockIns: stockIns.reverse(),
    tasks: tasks.reverse(),
    settings: {
      bakeryName: "SmartBake Bakery",
      address: "24, Gandhi Road, Coimbatore, Tamil Nadu 641001",
      phone: "0422 245 7788",
      managerName: "Anitha Krishnan",
      managerEmail: "manager@smartbake.example",
      notifyLowStock: true,
      notifyExpiry: true,
      notifySalary: true,
      adminPassword: DEMO_CREDENTIALS.admin.password,
      workerPassword: DEMO_CREDENTIALS.worker.password,
    },
    monthlyHistory,
  };
}
