import { api, apiRequest, createResource } from "../client";
import type { Id, Order, Payment } from "../types";

export interface OrderInput {
  location_id: Id;
  customer_id?: Id;
  delivery_address?: string;
  items: { product_id: Id; quantity: number }[];
}

const resource = createResource<Order, OrderInput>("orders");

export const orderService = {
  list: resource.list,
  get: resource.get,
  /** Make one key per checkout (crypto.randomUUID()) and reuse it on retries. */
  create: (input: OrderInput, idempotencyKey: string) =>
    apiRequest<{ data: Order }>("orders", {
      method: "POST",
      body: input,
      headers: { "Idempotency-Key": idempotencyKey },
    }),
  complete: (id: Id) => api.post<{ data: Order }>(`orders/${id}/complete`),
  cancel: (id: Id) => api.post<{ data: Order }>(`orders/${id}/cancel`),
  /** Sends the M-Pesa prompt. The order is paid only when payment_status says so. */
  pay: (id: Id, phone: string) => api.post<{ data: Payment }>(`orders/${id}/pay`, { phone }),
};
