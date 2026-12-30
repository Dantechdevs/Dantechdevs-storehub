import { api, createResource } from "../client";

export type KitchenStatus = "new" | "preparing" | "ready" | "served";

export interface TableOrder {
  id: number;
  order_number: string;
  table_id: number | null;
  kitchen_status: KitchenStatus | null;
  kitchen_note: string | null;
  payment_status: "unpaid" | "paid";
  /** An M-Pesa prompt sent to the customer that has not been confirmed yet (tables list only). */
  pending_payment_id?: number | null;
  total: string;
  created_at: string;
  items: { name: string; quantity: number }[];
}

export interface RestaurantTable {
  id: number;
  name: string;
  seats: number;
  occupied: boolean;
  amount_due: string;
  orders: TableOrder[];
}

export interface KitchenOrder extends TableOrder {
  table: string | null;
}

const tables = createResource<RestaurantTable, { name: string; seats: number }>("tables");

export const restaurantService = {
  tables: () => api.get<{ data: RestaurantTable[] }>("tables").then((r) => r.data),
  addTable: tables.create,
  updateTable: tables.update,
  removeTable: tables.remove,
  kitchen: () => api.get<{ data: KitchenOrder[] }>("kitchen").then((r) => r.data),
  /** Sends an M-Pesa prompt to the customer's phone. The order is paid only once verify says so. */
  payMpesa: (orderId: number, phone: string) => api.post<{ data: { id: number } }>(`orders/${orderId}/pay`, { phone }),
  verifyPayment: (paymentId: number) => api.post<{ data: { status: "pending" | "success" | "failed"; result: string | null } }>(`payments/${paymentId}/verify`),
  /** Moves a kitchen order to its next step; the server refuses skipped or repeated steps. */
  advance: (id: number, status: "preparing" | "ready" | "served") => api.put<{ data: TableOrder }>(`orders/${id}/kitchen`, { status }),
};
