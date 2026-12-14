import { api } from "../client";
import type { ReportSummary } from "../types";

export interface ReportRange {
  from: string;
  to: string;
}

export const reportService = {
  sales: (range: ReportRange) => api.get<{ data: ReportSummary }>("reports/sales", { ...range }),
  products: (range: ReportRange) => api.get<{ data: ReportSummary }>("reports/products", { ...range }),
  customers: (range: ReportRange) => api.get<{ data: ReportSummary }>("reports/customers", { ...range }),
  inventory: (range: ReportRange) => api.get<{ data: ReportSummary }>("reports/inventory", { ...range }),
};
