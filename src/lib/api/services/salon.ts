import { api } from "../client";

export interface SalonService {
  id: number;
  name: string;
  duration_minutes: number;
  price: string;
}

export interface Stylist {
  id: number;
  name: string;
}

export interface Appointment {
  id: number;
  service: string;
  stylist: string;
  customer_name: string;
  customer_phone: string | null;
  /** Shop-local time, HH:MM. */
  start_time: string;
  end_time: string;
  price: string;
  status: "booked" | "completed" | "cancelled" | "no_show";
  note: string | null;
  /** The sale made for this appointment; null until someone takes payment. */
  order_id: number | null;
  payment_status: "unpaid" | "paid" | null;
  pending_payment_id: number | null;
}

export interface Booking {
  service_id: number;
  stylist_id: number;
  customer_name: string;
  customer_phone: string | null;
  date: string;
  time: string;
  note: string | null;
}

export const salonService = {
  setup: () =>
    api.get<{ data: { services: SalonService[]; stylists: Stylist[]; today: string } }>("salon").then((r) => r.data),
  addService: (input: { name: string; duration_minutes: number; price: number }) => api.post("salon/services", input),
  removeService: (id: number) => api.delete<void>(`salon/services/${id}`),
  addStylist: (name: string) => api.post("salon/stylists", { name }),
  removeStylist: (id: number) => api.delete<void>(`salon/stylists/${id}`),
  appointments: (date: string) => api.get<{ data: Appointment[] }>("appointments", { date }).then((r) => r.data),
  book: (input: Booking) => api.post("appointments", input),
  setStatus: (id: number, status: "completed" | "cancelled" | "no_show") =>
    api.put(`appointments/${id}/status`, { status }),
  /** With "cash" the sale is recorded as paid; without it the sale waits for an M-Pesa prompt. */
  bill: (id: number, method?: "cash") =>
    api.post<{ data: { order_id: number } }>(`appointments/${id}/bill`, method ? { method } : {}),
};
