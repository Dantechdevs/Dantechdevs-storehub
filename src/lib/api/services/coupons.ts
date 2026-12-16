import { apiRequest } from "../client";

export interface Coupon {
  id: number | string;
  code: string;
  type: "percent" | "fixed";
  /** Money and percentages arrive as strings such as "10.00". */
  value: string;
  min_order: string;
  max_uses: number | null;
  used_count: number;
  starts_at: string | null;
  expires_at: string | null;
  active: boolean | number;
}

export interface CouponInput {
  code?: string;
  type?: "percent" | "fixed";
  value?: string;
  min_order?: string;
  max_uses?: number | null;
  starts_at?: string | null;
  expires_at?: string | null;
  active?: boolean;
}

export interface CouponCheck {
  code: string;
  discount: string;
  total: string;
}

/** Coupon endpoints (owner and manager manage; the check is also open to sales staff). */
export const couponService = {
  list: () => apiRequest<{ data: Coupon[]; total?: number; meta?: { total?: number } }>("coupons"),
  create: (body: CouponInput) => apiRequest<{ data: Coupon }>("coupons", { method: "POST", body }),
  update: (id: number | string, body: CouponInput) =>
    apiRequest<{ data: Coupon }>(`coupons/${id}`, { method: "PATCH", body }),
  remove: (id: number | string) => apiRequest<unknown>(`coupons/${id}`, { method: "DELETE" }),
  check: (code: string, subtotal: string) =>
    apiRequest<{ data: CouponCheck }>("coupons/check", { method: "POST", body: { code, subtotal } }),
};
