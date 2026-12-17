import { apiRequest, type ApiRequestOptions } from "../client";

export interface CartView {
  status: string;
  items: { product_id: number; name: string; quantity: number; line_total: string; in_stock: boolean }[];
  subtotal: string;
  currency_code: string;
}
export interface ShopOrder {
  order_number: string;
  status: string;
  payment_status: string;
  total: string;
  discount_total: string;
  currency_code: string;
  payment: { status: string; result: string | null } | null;
}
export interface CheckoutInput {
  name: string; phone: string; email?: string; address_line: string;
  town?: string; county?: string; notes?: string; coupon_code?: string;
}

/** Public shop calls. The secret cart token is the shopper's only identity. */
export function shopApi(slug: string) {
  const base = `stores/${encodeURIComponent(slug)}`;
  const call = <T>(path: string, token: string, options: ApiRequestOptions = {}) =>
    apiRequest<{ data: T }>(`${base}/${path}`, { ...options, headers: { "X-Cart-Token": token } }).then((r) => r.data);
  return {
    create: () => apiRequest<{ data: { token: string } }>(`${base}/cart`, { method: "POST" }).then((r) => r.data.token),
    cart: (t: string) => call<CartView>("cart", t),
    setItem: (t: string, product_id: number, quantity: number) =>
      call<CartView>("cart/items", t, { method: "POST", body: { product_id, quantity } }),
    remove: (t: string, id: number) => call<CartView>(`cart/items/${id}`, t, { method: "DELETE" }),
    checkout: (t: string, body: CheckoutInput) =>
      call<{ order: ShopOrder; payment_error: string | null; message: string }>("checkout", t, { method: "POST", body }),
    order: (t: string, no: string) => call<ShopOrder>(`orders/${no}`, t),
    pay: (t: string, no: string, phone: string) => call<ShopOrder>(`orders/${no}/pay`, t, { method: "POST", body: { phone } }),
    verify: (t: string, no: string) => call<ShopOrder>(`orders/${no}/verify`, t, { method: "POST" }),
  };
}
