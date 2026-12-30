import { api } from "../client";

export interface BookingOptions {
  services: { id: number; name: string; duration_minutes: number; price: string }[];
  stylists: { id: number; name: string }[];
  today: string;
  last_day: string;
  has_hours: boolean;
}

export interface BookingChoice {
  service_id: number;
  stylist_id: number;
  date: string;
}

export interface Booked {
  service: string;
  stylist: string;
  date: string;
  time: string;
  price: string;
}

const base = (slug: string) => `stores/${encodeURIComponent(slug)}`;

export const bookingService = {
  options: (slug: string) => api.get<{ data: BookingOptions }>(`${base(slug)}/salon`).then((r) => r.data),
  times: (slug: string, c: BookingChoice) =>
    api
      .get<{ data: string[] }>(`${base(slug)}/salon/times`, {
        service_id: c.service_id,
        stylist_id: c.stylist_id,
        date: c.date,
      })
      .then((r) => r.data),
  book: (slug: string, input: BookingChoice & { time: string; name: string; phone: string }) =>
    api.post<{ data: Booked }>(`${base(slug)}/appointments`, input).then((r) => r.data),
};
