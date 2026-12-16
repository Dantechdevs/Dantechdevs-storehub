import { api } from "../client";

export type Day = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface ShopExtras {
  brand_colour?: string | null; whatsapp?: string | null;
  instagram?: string | null; facebook?: string | null;
  hours?: Partial<Record<Day, { closed: boolean; open: string | null; close: string | null }>> | null;
}

export interface BusinessSettings {
  settings: ShopExtras;
  name: string; slug: string; country_code: string; currency_code: string; timezone: string;
  phone: string | null; email: string | null; address: string | null;
  description: string | null; logo_url: string | null;
  latitude: string | number | null; longitude: string | number | null;
}

export const settingsService = {
  show: () => api.get<{ data: BusinessSettings }>("settings"),
  update: (body: Partial<BusinessSettings>) => api.put<{ data: BusinessSettings }>("settings", body),
  uploadLogo: (file: File) => {
    const body = new FormData();
    body.append("logo", file);
    return api.post<{ data: BusinessSettings }>("settings/logo", body);
  },
};
