import { getApiBaseUrl } from "./config";
import { ApiError, ApiNetworkError, ApiNotConfiguredError } from "./errors";
import { getAuthToken, getBusinessId } from "./token";

export type QueryValue = string | number | boolean | null | undefined;

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/** Laravel's paginated resource shape. */
export interface Paginated<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export interface ListParams {
  page?: number;
  per_page?: number;
  search?: string;
  [filter: string]: QueryValue;
}

export function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>) {
  const url = `${baseUrl}/${path.replace(/^\/+/, "")}`;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs === "" ? url : `${url}?${qs}`;
}

function readFieldErrors(payload: unknown): Record<string, string[]> {
  if (typeof payload !== "object" || payload === null) return {};
  const errors: unknown = (payload as Record<string, unknown>)["errors"];
  if (typeof errors !== "object" || errors === null) return {};
  const out: Record<string, string[]> = {};
  for (const [field, messages] of Object.entries(errors)) {
    if (Array.isArray(messages)) out[field] = messages.map(String);
  }
  return out;
}

function readMessage(payload: unknown, status: number): string {
  if (typeof payload === "object" && payload !== null) {
    const message: unknown = (payload as Record<string, unknown>)["message"];
    if (typeof message === "string" && message !== "") return message;
  }
  return `The server answered with an error (${status}).`;
}

/** The backend answers 403 with this code until a person replaces a password someone else chose. */
function mustChangePassword(payload: unknown): boolean {
  return (
    typeof payload === "object" &&
    payload !== null &&
    (payload as Record<string, unknown>)["code"] === "password_change_required"
  );
}

/**
 * The single door to the Laravel REST API. Every service module calls this.
 * It resolves only when the backend answered 2xx; anything else throws, so the
 * interface can never show a success the backend did not confirm.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const baseUrl = getApiBaseUrl();
  if (baseUrl === null) throw new ApiNotConfiguredError();

  const headers: Record<string, string> = { Accept: "application/json", ...options.headers };
  const businessId = getBusinessId();
  if (businessId !== null) headers["X-Business-ID"] = businessId;
  if (baseUrl.includes("ngrok")) headers["ngrok-skip-browser-warning"] = "1";
  const token = getAuthToken();
  if (token !== null) headers["Authorization"] = `Bearer ${token}`;

  const init: RequestInit = { method: options.method ?? "GET", headers };
  if (options.signal) init.signal = options.signal;
  if (options.body instanceof FormData) {
    init.body = options.body;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(baseUrl, path, options.query), init);
  } catch {
    throw new ApiNetworkError();
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text !== "") {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    // From any page, a person who must choose a new password is sent to do it.
    if (
      response.status === 403 &&
      mustChangePassword(payload) &&
      typeof window !== "undefined" &&
      window.location.pathname !== "/change-password"
    ) {
      window.location.assign("/change-password");
    }
    throw new ApiError(response.status, readMessage(payload, response.status), readFieldErrors(payload));
  }
  return payload as T;
}

export const api = {
  get: <T>(path: string, query?: Record<string, QueryValue>) =>
    apiRequest<T>(path, query ? { query } : {}),
  post: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: "POST", body }),
  put: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: "PUT", body }),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: "DELETE" }),
};

/** Laravel's default paginator keeps its counters at the top level. */
export async function getList<T>(path: string, params?: ListParams): Promise<Paginated<T>> {
  const { data, current_page, last_page, per_page, total } = await api.get<
    { data: T[] } & Paginated<T>["meta"]
  >(path, params);
  return { data, meta: { current_page, last_page, per_page, total } };
}

/** Every page of a list, 100 at a time, up to 1,000 rows. */
export async function getAll<T>(path: string): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1, last = 1; page <= Math.min(last, 10); page++) {
    const r = await getList<T>(path, { page, per_page: 100 });
    rows.push(...r.data);
    last = r.meta.last_page;
  }
  return rows;
}

/** Standard REST resource: list, show, create, update, remove. */
export function createResource<T, TInput = Partial<T>>(basePath: string) {
  return {
    list: (params?: ListParams) => getList<T>(basePath, params),
    get: (id: string | number) => api.get<{ data: T }>(`${basePath}/${id}`),
    create: (input: TInput) => api.post<{ data: T }>(basePath, input),
    update: (id: string | number, input: Partial<TInput>) =>
      api.put<{ data: T }>(`${basePath}/${id}`, input),
    remove: (id: string | number) => api.delete<void>(`${basePath}/${id}`),
  };
}
