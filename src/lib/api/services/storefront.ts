import { api, getList } from "../client";

import type { ShopExtras } from "./settings";

export interface StoreInfo {
  name: string;
  slug: string;
  currency_code: string;
  description?: string | null; logo_url?: string | null;
  phone?: string | null; email?: string | null; address?: string | null;
  latitude?: string | number | null; longitude?: string | number | null;
  settings?: ShopExtras;
  mpesa_enabled?: boolean;
}

export interface StoreVariant {
  id: number;
  size: string | null;
  colour: string | null;
  price: string;
  compare_at_price?: string | null;
  in_stock: boolean;
  image_url?: string | null;
}

export interface StoreProduct {
  /** Empty for a product without sizes or colours. */
  variants?: StoreVariant[];
  id: number;
  name: string;
  description: string | null;
  price: string;
  compare_at_price?: string | null;
  in_stock: boolean;
  prescription_only?: boolean;
  category_id: number | null;
  image_url?: string | null;
}

export interface StoreCategory {
  id: number;
  name: string;
  products_count: number;
}

export interface MyStore extends StoreInfo {
  status: "pending" | "active" | "suspended";
  products: number;
  role: string;
  shop_type: string | null;
  permissions: string[];
}

export const storefrontService = {
  info: (slug: string) => api.get<{ data: StoreInfo }>(`stores/${encodeURIComponent(slug)}`),
  products: (slug: string, page: number, search: string, category?: number | null, sort?: string) =>
    getList<StoreProduct>(`stores/${encodeURIComponent(slug)}/products`, { page, search, category, sort }),
  categories: (slug: string) => api.get<{ data: StoreCategory[] }>(`stores/${encodeURIComponent(slug)}/categories`),
  mine: () => api.get<{ data: MyStore }>("my-store"),
};
