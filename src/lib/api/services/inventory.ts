import { api, getList, type ListParams } from "../client";
import type { Id, Location, StockLevel, StockMovement } from "../types";

interface StockChange {
  location_id: Id;
  product_id: Id;
  quantity: number;
  note?: string;
}

export const inventoryService = {
  locations: (params?: ListParams) => getList<Location>("locations", params),
  createLocation: (name: string) => api.post<{ data: Location }>("locations", { name }),
  list: (params?: ListParams) => getList<StockLevel>("inventory", params),
  lowStock: () => getList<StockLevel>("inventory", { low_stock: 1 }),
  movements: (id: Id) => getList<StockMovement>(`inventory/${id}/movements`),
  receive: (input: StockChange) => api.post<{ data: StockLevel }>("inventory/receive", input),
  adjust: (input: StockChange & { note: string }) =>
    api.post<{ data: StockLevel }>("inventory/adjust", input),
};
