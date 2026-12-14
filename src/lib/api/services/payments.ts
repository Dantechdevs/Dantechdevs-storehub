import { api } from "../client";
import type { Id, Payment } from "../types";

export const paymentService = {
  verify: (id: Id) => api.post<{ data: Payment }>(`payments/${id}/verify`),
};
