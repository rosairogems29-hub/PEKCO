const BASE = (import.meta.env.VITE_API_URL ?? "") + "/api";

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: Record<string, string[]>) { super(message); }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    credentials: "include",
    headers: opts.body ? { "Content-Type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const first = data.details ? Object.values<string[]>(data.details)[0]?.[0] : undefined;
    throw new ApiError(res.status, first ? `${data.error}: ${first}` : data.error ?? "Request failed", data.details);
  }
  return data as T;
}
