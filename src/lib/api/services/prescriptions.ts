import { api } from "../client";

export type PrescriptionSale = { order_number: string; sold_on: string; reference: string; items: string };

export const prescriptionService = {
  register: () => api.get<{ data: PrescriptionSale[] }>("prescriptions"),
  mark: (productId: number, flag: boolean) => api.put(`products/${productId}/prescription`, { prescription_only: flag }),
};
