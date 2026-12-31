import { api, getList } from "../client";

export interface Insights {
  on_trial: number;
  monthly_plan_value: number;
  collected_this_month: number;
  outstanding: number;
  overdue_invoices: number;
  monthly: { month: string; businesses: number; collected: number }[];
}
export interface BusinessProfile {
  id: number; name: string; slug: string; status: "pending" | "active" | "suspended";
  modules: { key: string; label: string; enabled: boolean }[];
  activity: { id: number; action: string; created_at: string }[];
  email: string | null; phone: string | null; industry: string | null;
  created_at: string; trial_ends_at: string | null;
  owner: { name: string; email: string } | null;
  plan: string | null; staff: number; products: number; orders: number; unpaid: number;
}
export interface PlatformPayment {
  id: number; business: string; amount: string; status: string; receipt: string | null; created_at: string;
}
export interface Plan { id: number; code: string; name: string; price: string; currency_code: string; ai_monthly_limit: number; features: string[] | null }
export interface AuditEntry {
  id: number; action: string; business_id: number | null; created_at: string;
  user: { name: string } | null;
}

export const platformService = {
  insights: () => api.get<{ data: Insights }>("superadmin/insights"),
  businesses: (page: number, search: string, status: string) =>
    getList<{ id: number; name: string; status: "pending" | "active" | "suspended"; created_at: string }>(
      `superadmin/businesses?${new URLSearchParams({ page: String(page), search, status })}`,
    ),
  business: (id: number) => api.get<{ data: BusinessProfile }>(`superadmin/businesses/${id}`),
  setIndustry: (id: number, type: string) => api.put(`superadmin/businesses/${id}/industry`, { type }),
  setModule: (id: number, key: string, enabled: boolean) => api.put(`superadmin/businesses/${id}/modules/${key}`, { enabled }),
  payments: (page: number) => getList<PlatformPayment>("superadmin/payments", { page }),
  plans: () => api.get<{ data: Plan[] }>("superadmin/plans"),
  updatePlan: (id: number, body: { name: string; price: string; ai_monthly_limit: number; features: string[] }) =>
    api.put<{ data: Plan }>(`superadmin/plans/${id}`, body),
  industries: () => api.get<{ data: { key: string; label: string; categories: string[]; hub: string | null; businesses: number }[] }>("superadmin/industries"),
  users: (page: number) => getList<{ id: number; name: string; email: string; is_super_admin: number; businesses: number; created_at: string }>("superadmin/users", { page }),
  transactions: (page: number) => getList<PlatformPayment & { phone: string }>("superadmin/transactions", { page }),
  settings: () => api.get<{ data: Record<string, string | number>; profile: Record<string, string> }>("superadmin/settings"),
  auditLogs: (page: number) => getList<AuditEntry>("superadmin/audit-logs", { page }),
};
