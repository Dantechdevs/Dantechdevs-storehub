import { api } from "../client";

export interface Totals { sales: number; cost: number; profit: number; discounts: number; uncosted_sales: number }
export interface ProductRow { name: string; quantity: number; sales: number; profit: number; uncosted: boolean }
export interface Analysis {
  currency_code: string;
  totals: Totals;
  previous: Totals;
  daily: { date: string; sales: number; profit: number }[];
  products: ProductRow[];
}

export const reportService = {
  analysis: (from: string, to: string) =>
    api.get<{ data: Analysis }>(`reports/analysis?from=${from}&to=${to}`),
};
