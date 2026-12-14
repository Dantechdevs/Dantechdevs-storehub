import { api, getList, type ListParams } from "../client";
import type { Invoice, Subscription, SubscriptionPlan } from "../types";

export const subscriptionService = {
  current: () =>
    api.get<{ data: { subscription: Subscription; restricted: boolean; plans: SubscriptionPlan[] } }>(
      "subscription",
    ),
  /** Takes effect from the next billing period. */
  changePlan: (plan: SubscriptionPlan["code"]) => api.put("subscription/plan", { plan }),
  invoices: (params?: ListParams) => getList<Invoice>("subscription/invoices", params),
};
