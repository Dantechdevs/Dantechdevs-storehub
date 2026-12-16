import { apiRequest } from "../client";

export const ASSIGNABLE_ROLES = ["manager", "sales_attendant", "inventory_officer"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export const ROLE_LABELS: Record<string, string> = {
  owner: "Owner",
  manager: "Manager",
  sales_attendant: "Sales attendant",
  inventory_officer: "Inventory officer",
};

export interface TeamMember {
  id: number | string;
  name: string;
  email: string;
  role: string;
}

/** Team endpoints (owner and manager only). Every call must be confirmed by the API. */
export const teamService = {
  list: () => apiRequest<{ data: TeamMember[] }>("team"),
  add: (body: { name: string; email: string; password: string; role: AssignableRole }) =>
    apiRequest<{ data: TeamMember }>("team", { method: "POST", body }),
  changeRole: (id: number | string, role: AssignableRole) =>
    apiRequest<{ data: TeamMember }>(`team/${id}`, { method: "PATCH", body: { role } }),
  remove: (id: number | string) => apiRequest<unknown>(`team/${id}`, { method: "DELETE" }),
};
