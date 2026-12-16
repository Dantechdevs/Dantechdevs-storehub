import { api, getList } from "../client";

export interface StoreInfo {
  name: string;
  slug: string;
  currency_code: string;
}

export interface StoreProduct {
  id: number;
  name: string;
  description: string | null;
  price: string;
  in_stock: boolean;
}

export interface MyStore extends StoreInfo {
  status: "active" | "suspended";
  products: number;
}

export const storefrontService = {
  info: (slug: string) => api.get<{ data: StoreInfo }>(`stores/${encodeURIComponent(slug)}`),
  products: (slug: string, page: number, search: string) =>
    getList<StoreProduct>(`stores/${encodeURIComponent(slug)}/products`, { page, search }),
  mine: () => api.get<{ data: MyStore }>("my-store"),
};
