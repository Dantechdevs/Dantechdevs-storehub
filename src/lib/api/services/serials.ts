import { api } from "../client";

export type Unit = { id: number; product_id: number; serial: string };
export type Lookup = { serial: string; product: string; order_number: string | null; sold_on: string | null; customer: string | null; warranty_ends_on: string | null; covered: boolean };

export const serialService = {
  available: () => api.get<{ data: Unit[] }>("serials"),
  add: (body: { product_id: number; serials: string[]; warranty_months?: number }) => api.post<{ data: { added: number } }>("serials", body),
  lookup: (serial: string) => api.get<{ data: Lookup }>(`serials/lookup?serial=${encodeURIComponent(serial)}`),
};
