import { api, getList, type ListParams } from "../client";
import type { SubscriptionPlan } from "../types";

export interface SubscriptionInfo {
  id: number | string;
  plan: SubscriptionPlan;
  period_start: string;
  period_end: string;
  next_plan_id?: number | string | null;
}

/** Fields the backend may send for an invoice; only some are shown, so all but id are optional. */
export interface SubInvoice {
  id: number | string;
  number: string;
  amount: string;
  currency_code: string;
  period_start?: string | null;
  period_end?: string | null;
  due_at?: string | null;
  paid_at?: string | null;
  status?: string | null;
}

export interface SubPayment {
  id: number | string;
  invoice_id?: number | string | null;
  amount: string;
  status: string;
  created_at?: string | null;
}

export const subscriptionService = {
  current: () =>
    api.get<{ data: { subscription: SubscriptionInfo; restricted: boolean; plans: SubscriptionPlan[] } }>(
      "subscription",
    ),
  /** Takes effect from the next billing period. */
  changePlan: (plan: SubscriptionPlan["code"]) => api.put("subscription/plan", { plan }),
  invoices: (params?: ListParams) => getList<SubInvoice>("subscription/invoices", params),
  payments: (params?: ListParams) => getList<SubPayment>("subscription/payments", params),
  /** Sends the M-Pesa prompt to the phone. The invoice is not paid until a later check confirms it. */
  pay: (invoiceId: number | string, phone: string) =>
    api.post<{ data: SubPayment; message?: string }>(`subscription/invoices/${invoiceId}/pay`, { phone }),
  /** Asks M-Pesa for the final result of one payment. */
  verify: (paymentId: number | string) =>
    api.post<{ data: SubPayment }>(`subscription/payments/${paymentId}/verify`),
};
