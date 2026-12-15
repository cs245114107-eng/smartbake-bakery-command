// Shapes of every record in SmartBake. These mirror the documents a future
// MongoDB collection would hold, so the REST API can return the same objects.

export type Role = "admin" | "worker";
export type BatchStatus = "Planned" | "In Progress" | "Completed";
export type TaskStatus = "Pending" | "In Progress" | "Completed";
export type SalesChannel = "Direct Customer" | "Shop Supply" | "Bulk Order";
export type StockStatus = "In Stock" | "Low Stock" | "Out of Stock";
export type PaymentStatus = "Paid" | "Pending";
export type WasteKind = "Waste" | "Expired";

export interface Material {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  minLevel: number;
  unitCost: number;
  supplier: string;
  supplierPhone: string;
}

export interface RecipeItem {
  materialId: string;
  /** Quantity of the material needed for ONE unit of the product. */
  quantity: number;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  shelfLifeDays: number;
  minLevel: number;
  recipeNotes: string;
  recipe: RecipeItem[];
}

export interface Batch {
  id: string;
  batchNo: string;
  productId: string;
  date: string;
  quantity: number;
  materialsUsed: RecipeItem[];
  workerIds: string[];
  labour: number;
  other: number;
  status: BatchStatus;
}

export interface Worker {
  id: string;
  code: string;
  name: string;
  designation: string;
  phone: string;
  joinDate: string;
  salary: number;
}

export interface SalaryRecord {
  id: string;
  workerId: string;
  /** YYYY-MM */
  month: string;
  amount: number;
  status: PaymentStatus;
  paidOn: string;
  method: string;
}

export interface Sale {
  id: string;
  date: string;
  customer: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  channel: SalesChannel;
}

export interface WasteRecord {
  id: string;
  date: string;
  productId: string;
  quantity: number;
  kind: WasteKind;
  expiryDate: string;
  reason: string;
  loss: number;
}

export interface StockIn {
  id: string;
  date: string;
  materialId: string;
  quantity: number;
  note: string;
}

export interface Task {
  id: string;
  workerId: string;
  batchId: string;
  productId: string;
  quantity: number;
  date: string;
  status: TaskStatus;
}

export interface Settings {
  bakeryName: string;
  address: string;
  phone: string;
  managerName: string;
  managerEmail: string;
  notifyLowStock: boolean;
  notifyExpiry: boolean;
  notifySalary: boolean;
  adminPassword: string;
  workerPassword: string;
}

export interface MonthSummary {
  /** YYYY-MM */
  month: string;
  revenue: number;
  production: number;
}

export interface BakeryData {
  materials: Material[];
  products: Product[];
  batches: Batch[];
  workers: Worker[];
  salaries: SalaryRecord[];
  sales: Sale[];
  waste: WasteRecord[];
  stockIns: StockIn[];
  tasks: Task[];
  settings: Settings;
  /** Totals for months before the detailed sample records start. */
  monthlyHistory: MonthSummary[];
}

export interface Session {
  role: Role;
  username: string;
  /** Empty for the Admin / Manager role. */
  workerId: string;
}

export type Result = { ok: true } | { ok: false; error: string };
