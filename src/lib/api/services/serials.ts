import { api } from "../client";

export type Unit = { id: number; product_id: number; serial: string };
export type Lookup = { serial: string; product: string; order_number: string | null; sold_on: string | null; customer: string | null; warranty_ends_on: string | null; covered: boolean };

export type Pending = { type: "order" | "invoice"; id: number; number: string; product_id: number; product: string; needed: number; sold_on: string };

export const serialService = {
  pending: () => api.get<{ data: Pending[] }>("serials/pending"),
  assign: (body: { type: string; id: number; product_id: number; serial_ids: number[] }) => api.post("serials/assign", body),
  available: () => api.get<{ data: Unit[] }>("serials"),
  add: (body: { product_id: number; serials: string[]; warranty_months?: number }) => api.post<{ data: { added: number } }>("serials", body),
  remove: (id: number) => api.delete<void>(`serials/${id}`),
  lookup: (serial: string) => api.get<{ data: Lookup }>(`serials/lookup?serial=${encodeURIComponent(serial)}`),
};
