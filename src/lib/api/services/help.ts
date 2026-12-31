import { api } from "../client";

export interface Announcement { id: number; title: string; body: string; created_at: string }
export interface Ticket { id: number; subject: string; message: string; reply: string | null; status: string; business?: string }
export interface Module { key: string; label: string; enabled: boolean }

export const helpService = {
  announcements: () => api.get<{ data: Announcement[] }>("announcements"),
  tickets: () => api.get<{ data: Ticket[] }>("support"),
  openTicket: (body: { subject: string; message: string }) => api.post("support", body),
  adminModules: () => api.get<{ data: Module[] }>("superadmin/modules"),
  setModule: (key: string, enabled: boolean) => api.put(`superadmin/modules/${key}`, { enabled }),
  adminAnnouncements: () => api.get<{ data: Announcement[] }>("superadmin/announcements"),
  publish: (body: { title: string; body: string; audience: string }) => api.post("superadmin/announcements", body),
  remove: (id: number) => api.delete(`superadmin/announcements/${id}`),
  adminTickets: () => api.get<{ data: Ticket[] }>("superadmin/tickets"),
  reply: (id: number, reply: string) => api.put(`superadmin/tickets/${id}`, { reply }),
};
