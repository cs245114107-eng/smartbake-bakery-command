// Single source of truth for the prototype: sample data kept in React state and
// saved to localStorage. Every action validates first and returns a Result, the
// same contract a REST call to the future Express API will follow.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { createSeedData, DEMO_CREDENTIALS, DEMO_WORKER_ID } from "@/data/seed";
import type {
  BakeryData,
  Batch,
  BatchStatus,
  Material,
  Product,
  Result,
  Role,
  Sale,
  Session,
  Settings,
  StockIn,
  Task,
  TaskStatus,
  WasteRecord,
  Worker,
} from "@/data/types";
import { newId, todayISO } from "@/utils/format";
import {
  consumeMaterials,
  expiryAlerts,
  finishedStock,
  materialShortages,
  materialsNeeded,
  recommendProduction,
  stockOutError,
  type ExpiryAlert,
  type FinishedStock,
  type Recommendation,
} from "@/utils/stock";

const DATA_KEY = "smartbake-data-v1";
const SESSION_KEY = "smartbake-session-v1";

const ok: Result = { ok: true };
const fail = (error: string): Result => ({ ok: false, error });

const emptyData: BakeryData = {
  materials: [],
  products: [],
  batches: [],
  workers: [],
  salaries: [],
  sales: [],
  waste: [],
  stockIns: [],
  tasks: [],
  monthlyHistory: [],
  settings: {
    bakeryName: "SmartBake Bakery",
    address: "",
    phone: "",
    managerName: "",
    managerEmail: "",
    notifyLowStock: true,
    notifyExpiry: true,
    notifySalary: true,
    adminPassword: DEMO_CREDENTIALS.admin.password,
    workerPassword: DEMO_CREDENTIALS.worker.password,
  },
};

export interface NewBatch {
  batchNo: string;
  productId: string;
  date: string;
  quantity: number;
  workerIds: string[];
  labour: number;
  other: number;
}

interface Store {
  ready: boolean;
  today: string;
  data: BakeryData;
  session: Session | null;
  stock: Record<string, FinishedStock>;
  expiry: ExpiryAlert[];
  recommendations: Recommendation[];
  login: (username: string, password: string, role: Role) => Result;
  logout: () => void;
  saveMaterial: (material: Material) => Result;
  deleteMaterial: (id: string) => Result;
  saveProduct: (product: Product) => Result;
  deleteProduct: (id: string) => Result;
  addBatch: (input: NewBatch) => Result;
  setBatchStatus: (id: string, status: BatchStatus) => Result;
  deleteBatch: (id: string) => Result;
  saveWorker: (worker: Worker) => Result;
  generateSalaries: (month: string) => Result;
  paySalary: (id: string, paidOn: string, method: string) => Result;
  addSale: (sale: Omit<Sale, "id">) => Result;
  addWaste: (record: Omit<WasteRecord, "id">) => Result;
  addStockIn: (entry: Omit<StockIn, "id">) => Result;
  setTaskStatus: (id: string, status: TaskStatus) => void;
  saveSettings: (patch: Partial<Settings>) => void;
  changePassword: (current: string, next: string) => Result;
  resetData: () => void;
}

const StoreContext = createContext<Store | null>(null);

const isBad = (n: number) => !Number.isFinite(n) || n < 0;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState("");
  const [data, setData] = useState<BakeryData>(emptyData);
  const [session, setSession] = useState<Session | null>(null);

  // Browser storage is read after the first render so the server-rendered page
  // and the browser's first render match.
  useEffect(() => {
    const now = todayISO();
    let loaded: BakeryData | null = null;
    let savedSession: Session | null = null;
    try {
      const raw = window.localStorage.getItem(DATA_KEY);
      if (raw) loaded = JSON.parse(raw) as BakeryData;
      const rawSession = window.localStorage.getItem(SESSION_KEY);
      if (rawSession) savedSession = JSON.parse(rawSession) as Session;
    } catch {
      loaded = null;
    }
    setToday(now);
    setData(loaded ?? createSeedData(now));
    setSession(savedSession);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
    } catch {
      // Storage full or blocked: the app keeps working from memory.
    }
  }, [data, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore: the session then lasts until the tab closes.
    }
  }, [session, ready]);

  const stock = useMemo(
    () => finishedStock(data.products, data.batches, data.sales, data.waste),
    [data.products, data.batches, data.sales, data.waste],
  );
  const expiry = useMemo(
    () => (today ? expiryAlerts(data.products, data.batches, stock, today) : []),
    [data.products, data.batches, stock, today],
  );
  const recommendations = useMemo(
    () => (today ? recommendProduction(data.products, data.sales, stock, today) : []),
    [data.products, data.sales, stock, today],
  );

  const store: Store = {
    ready,
    today,
    data,
    session,
    stock,
    expiry,
    recommendations,

    login(username, password, role) {
      const name = username.trim().toLowerCase();
      if (role === "admin") {
        if (name !== DEMO_CREDENTIALS.admin.username || password !== data.settings.adminPassword) {
          return fail("Incorrect username or password for Admin / Manager.");
        }
        setSession({ role, username: name, workerId: "" });
        return ok;
      }
      const worker =
        name === DEMO_CREDENTIALS.worker.username
          ? data.workers.find((w) => w.id === DEMO_WORKER_ID)
          : data.workers.find((w) => w.code.toLowerCase() === name);
      if (!worker || password !== data.settings.workerPassword) {
        return fail("Incorrect username or password for Worker.");
      }
      setSession({ role, username: name, workerId: worker.id });
      return ok;
    },

    logout() {
      setSession(null);
    },

    saveMaterial(material) {
      const name = material.name.trim();
      if (!name) return fail("Enter the material name.");
      if (!material.unit.trim()) return fail("Enter the unit, such as kg or L.");
      if (isBad(material.quantity) || isBad(material.minLevel) || isBad(material.unitCost)) {
        return fail("Quantity, minimum level and unit cost cannot be negative.");
      }
      const clash = data.materials.some(
        (m) => m.id !== material.id && m.name.toLowerCase() === name.toLowerCase(),
      );
      if (clash) return fail(`${name} is already in the list.`);
      setData((d) => {
        const next = { ...material, name };
        const exists = d.materials.some((m) => m.id === material.id);
        return {
          ...d,
          materials: exists
            ? d.materials.map((m) => (m.id === material.id ? next : m))
            : [...d.materials, { ...next, id: newId("m") }],
        };
      });
      return ok;
    },

    deleteMaterial(id) {
      const users = data.products.filter((p) => p.recipe.some((r) => r.materialId === id));
      if (users.length > 0) {
        return fail(
          `This material is used in the recipe for ${users.map((p) => p.name).join(", ")}. Remove it from the recipe first.`,
        );
      }
      setData((d) => ({ ...d, materials: d.materials.filter((m) => m.id !== id) }));
      return ok;
    },

    saveProduct(product) {
      const name = product.name.trim();
      if (!name) return fail("Enter the product name.");
      if (!(product.price > 0)) return fail("Selling price must be more than zero.");
      if (isBad(product.cost) || isBad(product.minLevel)) {
        return fail("Production cost and minimum stock cannot be negative.");
      }
      if (!(product.shelfLifeDays >= 1)) return fail("Shelf life must be at least 1 day.");
      if (product.recipe.some((r) => !r.materialId || !(r.quantity > 0))) {
        return fail("Every recipe row needs a material and a quantity above zero.");
      }
      const ids = product.recipe.map((r) => r.materialId);
      if (new Set(ids).size !== ids.length) return fail("A material appears twice in the recipe.");
      const clash = data.products.some(
        (p) => p.id !== product.id && p.name.toLowerCase() === name.toLowerCase(),
      );
      if (clash) return fail(`${name} already exists.`);
      setData((d) => {
        const next = { ...product, name };
        const exists = d.products.some((p) => p.id === product.id);
        return {
          ...d,
          products: exists
            ? d.products.map((p) => (p.id === product.id ? next : p))
            : [...d.products, { ...next, id: newId("p") }],
        };
      });
      return ok;
    },

    deleteProduct(id) {
      const used =
        data.batches.some((b) => b.productId === id) ||
        data.sales.some((s) => s.productId === id) ||
        data.waste.some((w) => w.productId === id);
      if (used) {
        return fail("This product has production, sales or waste records, so it cannot be deleted.");
      }
      setData((d) => ({ ...d, products: d.products.filter((p) => p.id !== id) }));
      return ok;
    },

    addBatch(input) {
      const product = data.products.find((p) => p.id === input.productId);
      if (!product) return fail("Choose a product.");
      if (!input.date) return fail("Choose the production date.");
      if (!input.batchNo.trim()) return fail("Enter a batch number.");
      if (data.batches.some((b) => b.batchNo.toLowerCase() === input.batchNo.trim().toLowerCase())) {
        return fail(`Batch number ${input.batchNo.trim()} is already used.`);
      }
      if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
        return fail("Production quantity must be a whole number above zero.");
      }
      if (input.workerIds.length === 0) return fail("Select at least one worker.");
      if (isBad(input.labour) || isBad(input.other)) return fail("Expenses cannot be negative.");
      const used = materialsNeeded(product.recipe, input.quantity);
      const short = materialShortages(data.materials, used);
      if (short.length > 0) {
        return fail(
          `Not enough raw material: ${short
            .map((s) => `${s.name} (need ${s.needed} ${s.unit}, have ${s.available} ${s.unit})`)
            .join("; ")}.`,
        );
      }
      const batch: Batch = {
        id: newId("b"),
        batchNo: input.batchNo.trim(),
        productId: product.id,
        date: input.date,
        quantity: input.quantity,
        materialsUsed: used,
        workerIds: input.workerIds,
        labour: input.labour,
        other: input.other,
        status: "Planned",
      };
      const tasks: Task[] = input.workerIds.map((workerId) => ({
        id: newId("t"),
        workerId,
        batchId: batch.id,
        productId: product.id,
        quantity: input.quantity,
        date: input.date,
        status: "Pending",
      }));
      setData((d) => ({ ...d, batches: [batch, ...d.batches], tasks: [...tasks, ...d.tasks] }));
      return ok;
    },

    setBatchStatus(id, status) {
      const batch = data.batches.find((b) => b.id === id);
      if (!batch) return fail("Batch not found.");
      if (batch.status === "Completed") return fail("This batch is already completed.");
      if (status === "Completed") {
        const short = materialShortages(data.materials, batch.materialsUsed);
        if (short.length > 0) {
          return fail(
            `Cannot complete ${batch.batchNo}. Not enough ${short
              .map((s) => `${s.name} (need ${s.needed} ${s.unit}, have ${s.available} ${s.unit})`)
              .join("; ")}.`,
          );
        }
      }
      setData((d) => ({
        ...d,
        batches: d.batches.map((b) => (b.id === id ? { ...b, status } : b)),
        // Completing a batch takes its raw materials out of stock. Finished
        // stock rises on its own because it is counted from completed batches.
        materials:
          status === "Completed" ? consumeMaterials(d.materials, batch.materialsUsed) : d.materials,
        tasks:
          status === "Completed"
            ? d.tasks.map((t) => (t.batchId === id ? { ...t, status: "Completed" as const } : t))
            : d.tasks,
      }));
      return ok;
    },

    deleteBatch(id) {
      const batch = data.batches.find((b) => b.id === id);
      if (!batch) return fail("Batch not found.");
      if (batch.status === "Completed") {
        return fail("Completed batches are part of the stock history and cannot be deleted.");
      }
      setData((d) => ({
        ...d,
        batches: d.batches.filter((b) => b.id !== id),
        tasks: d.tasks.filter((t) => t.batchId !== id),
      }));
      return ok;
    },

    saveWorker(worker) {
      if (!worker.name.trim()) return fail("Enter the worker's name.");
      if (!worker.designation.trim()) return fail("Enter the designation.");
      if (!/^[0-9 +-]{10,15}$/.test(worker.phone.trim())) {
        return fail("Enter a valid contact number with at least 10 digits.");
      }
      if (!worker.joinDate) return fail("Choose the joining date.");
      if (!(worker.salary > 0)) return fail("Monthly salary must be more than zero.");
      setData((d) => {
        const exists = d.workers.some((w) => w.id === worker.id);
        if (exists) {
          return { ...d, workers: d.workers.map((w) => (w.id === worker.id ? worker : w)) };
        }
        const highest = d.workers.reduce((max, w) => Math.max(max, Number(w.code.slice(1)) || 0), 0);
        const code = `W${String(highest + 1).padStart(3, "0")}`;
        return { ...d, workers: [...d.workers, { ...worker, id: newId("w"), code }] };
      });
      return ok;
    },

    generateSalaries(month) {
      if (!/^\d{4}-\d{2}$/.test(month)) return fail("Choose a month.");
      const missing = data.workers.filter(
        (w) => !data.salaries.some((s) => s.workerId === w.id && s.month === month),
      );
      if (missing.length === 0) return fail("Salary entries already exist for every worker that month.");
      setData((d) => ({
        ...d,
        salaries: [
          ...missing.map((w) => ({
            id: newId("sal"),
            workerId: w.id,
            month,
            amount: w.salary,
            status: "Pending" as const,
            paidOn: "",
            method: "",
          })),
          ...d.salaries,
        ],
      }));
      return ok;
    },

    paySalary(id, paidOn, method) {
      if (!paidOn) return fail("Choose the payment date.");
      if (!method) return fail("Choose the payment method.");
      setData((d) => ({
        ...d,
        salaries: d.salaries.map((s) =>
          s.id === id ? { ...s, status: "Paid" as const, paidOn, method } : s,
        ),
      }));
      return ok;
    },

    addSale(sale) {
      const product = data.products.find((p) => p.id === sale.productId);
      if (!product) return fail("Choose a product.");
      if (!sale.customer.trim()) return fail("Enter the customer name.");
      if (!sale.date) return fail("Choose the sales date.");
      if (sale.date > today) return fail("Sales date cannot be in the future.");
      if (!Number.isInteger(sale.quantity)) return fail("Quantity must be a whole number.");
      if (!(sale.unitPrice > 0)) return fail("Unit price must be more than zero.");
      const error = stockOutError(product.name, stock[product.id]?.available ?? 0, sale.quantity);
      if (error) return fail(error);
      setData((d) => ({
        ...d,
        sales: [{ ...sale, customer: sale.customer.trim(), id: newId("s") }, ...d.sales],
      }));
      return ok;
    },

    addWaste(record) {
      const product = data.products.find((p) => p.id === record.productId);
      if (!product) return fail("Choose a product.");
      if (!record.date) return fail("Choose the waste date.");
      if (record.date > today) return fail("Waste date cannot be in the future.");
      if (!Number.isInteger(record.quantity)) return fail("Quantity must be a whole number.");
      if (!record.reason.trim()) return fail("Enter the reason for the waste.");
      if (isBad(record.loss)) return fail("Estimated loss cannot be negative.");
      const error = stockOutError(product.name, stock[product.id]?.available ?? 0, record.quantity);
      if (error) return fail(error);
      setData((d) => ({ ...d, waste: [{ ...record, id: newId("x") }, ...d.waste] }));
      return ok;
    },

    addStockIn(entry) {
      const material = data.materials.find((m) => m.id === entry.materialId);
      if (!material) return fail("Choose a raw material.");
      if (!entry.date) return fail("Choose the date.");
      if (!(entry.quantity > 0)) return fail("Quantity must be more than zero.");
      setData((d) => ({
        ...d,
        stockIns: [{ ...entry, id: newId("in") }, ...d.stockIns],
        materials: d.materials.map((m) =>
          m.id === entry.materialId
            ? { ...m, quantity: Math.round((m.quantity + entry.quantity) * 1000) / 1000 }
            : m,
        ),
      }));
      return ok;
    },

    setTaskStatus(id, status) {
      setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, status } : t)) }));
    },

    saveSettings(patch) {
      setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
    },

    changePassword(current, next) {
      const key = session?.role === "worker" ? "workerPassword" : "adminPassword";
      if (current !== data.settings[key]) return fail("Your current password is not correct.");
      if (next.length < 6) return fail("The new password needs at least 6 characters.");
      if (next === current) return fail("Choose a password different from the current one.");
      setData((d) => ({ ...d, settings: { ...d.settings, [key]: next } }));
      return ok;
    },

    resetData() {
      setData(createSeedData(todayISO()));
    },
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}

