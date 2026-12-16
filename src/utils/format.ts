const pad = (n: number) => String(n).padStart(2, "0");

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayISO = () => toISO(new Date());

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

/** Whole days from `b` to `a` (positive when `a` is later). */
export function diffDays(a: string, b: string): number {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86_400_000);
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  return parseISO(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export const shortDay = (iso: string) =>
  parseISO(iso).toLocaleDateString("en-IN", { weekday: "short" });

export const shortDate = (iso: string) =>
  parseISO(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

export const monthKey = (iso: string) => iso.slice(0, 7);

export function addMonths(key: string, months: number): string {
  const d = parseISO(`${key}-01`);
  d.setMonth(d.getMonth() + months);
  return toISO(d).slice(0, 7);
}

export function monthLabel(key: string, long = false): string {
  return parseISO(`${key}-01`).toLocaleDateString("en-IN", {
    month: long ? "long" : "short",
    year: long ? "numeric" : "2-digit",
  });
}

export const money = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export const num = (n: number) => Number(n.toFixed(2)).toLocaleString("en-IN");

let counter = 0;
/** Temporary client-side id. MongoDB will supply `_id` once the API exists. */
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter}`;
}

/** Quantity with up to 4 decimals, for small recipe amounts such as 0.0015 kg. */
export const qty = (n: number) =>
  Number(n.toFixed(4)).toLocaleString("en-IN", { maximumFractionDigits: 4 });
