import { api, createResource } from "../client";
import type { Business, Id } from "../types";

export const businessService = {
  ...createResource<Business>("businesses"),
  approve: (id: Id) => api.post<{ data: Business }>(`businesses/${id}/approve`),
  suspend: (id: Id, reason: string) =>
    api.post<{ data: Business }>(`businesses/${id}/suspend`, { reason }),
  reactivate: (id: Id) => api.post<{ data: Business }>(`businesses/${id}/reactivate`),
  /** The business of the signed-in owner. */
  current: () => api.get<{ data: Business }>("business"),
  publishStore: () => api.post<{ data: Business }>("business/publish"),
};
