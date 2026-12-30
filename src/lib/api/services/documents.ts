import { api, getList } from "../client";

export interface DocumentLine {
  product_id: number | null;
  description: string;
  quantity: number;
  unit_price: string;
  line_total: string;
}

export interface SalesDocument {
  id: number;
  type: "quotation" | "invoice";
  number: string;
  status: "open" | "converted" | "cancelled" | "unpaid" | "part_paid" | "paid";
  customer_name: string;
  customer_phone: string | null;
  issue_date: string;
  due_date: string | null;
  items: DocumentLine[];
  currency_code: string;
  subtotal: string;
  discount: string;
  total: string;
  amount_paid: string;
  notes: string | null;
}

export interface PrintableDocument extends SalesDocument {
  business: { name: string; phone: string | null; email: string | null; address: string | null };
  mpesa: { type: string; number: string } | null;
}

export interface NewDocument {
  type: "quotation" | "invoice";
  customer_name: string;
  customer_phone: string | null;
  due_date: string | null;
  location_id: number | null;
  discount: number;
  notes: string | null;
  items: { product_id: number | null; description: string; quantity: number; unit_price: number }[];
}

export const documentService = {
  list: (type: string, page: number, search: string) => getList<SalesDocument>("documents", { type, page, search }),
  show: (id: number) => api.get<{ data: PrintableDocument }>(`documents/${id}`),
  create: (input: NewDocument) => api.post<{ data: SalesDocument }>("documents", input),
  invoice: (id: number, location_id: number | null) => api.post(`documents/${id}/invoice`, { location_id }),
  pay: (id: number, input: { amount: number; method: string; reference: string | null }) =>
    api.post(`documents/${id}/payments`, input),
  cancel: (id: number) => api.post(`documents/${id}/cancel`),
};
