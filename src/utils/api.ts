// Placeholder for the future MERN backend (Node.js + Express.js + MongoDB).
// The prototype keeps all data in StoreContext + localStorage. When the REST
// API exists, each action in StoreContext calls `apiRequest` instead of
// updating local state, and `token` is the JWT returned by POST /api/auth/login.

export const API_ENDPOINTS = {
  login: "/api/auth/login",
  materials: "/api/materials",
  products: "/api/products",
  batches: "/api/production",
  workers: "/api/workers",
  salaries: "/api/salaries",
  sales: "/api/sales",
  waste: "/api/waste",
  stock: "/api/stock",
  reports: "/api/reports",
  settings: "/api/settings",
} as const;

export async function apiRequest<T>(
  baseUrl: string,
  path: string,
  options: { method?: string; body?: unknown; token?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.token) headers["Authorization"] = `Bearer ${options.token}`;
  const init: RequestInit = { method: options.method ?? "GET", headers };
  if (options.body !== undefined) init.body = JSON.stringify(options.body);
  const response = await fetch(`${baseUrl}${path}`, init);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return (await response.json()) as T;
}
