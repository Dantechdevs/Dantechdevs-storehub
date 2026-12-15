import { api, getList } from "../client";

export interface PlatformOverview {
  businesses: number;
  active: number;
  suspended: number;
  users: number;
  orders: number;
}

export interface PlatformBusiness {
  id: number;
  name: string;
  status: "active" | "suspended";
  created_at: string;
}

export const superAdminService = {
  overview: () => api.get<{ data: PlatformOverview }>("superadmin/overview"),
  businesses: (page: number) => getList<PlatformBusiness>("superadmin/businesses", { page }),
  setStatus: (id: number, status: PlatformBusiness["status"]) =>
    api.patch<{ data: PlatformBusiness }>(`superadmin/businesses/${id}/status`, { status }),
};
