import { api, createResource } from "../client";

export type KitchenStatus = "new" | "preparing" | "ready" | "served";

export interface TableOrder {
  id: number;
  order_number: string;
  table_id: number | null;
  kitchen_status: KitchenStatus | null;
  kitchen_note: string | null;
  payment_status: "unpaid" | "paid";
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
  /** Moves a kitchen order to its next step; the server refuses skipped or repeated steps. */
  advance: (id: number, status: "preparing" | "ready" | "served") => api.put<{ data: TableOrder }>(`orders/${id}/kitchen`, { status }),
};
