import { createResource } from "../client";

export interface Supplier {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
}

export const supplierService = createResource<Supplier>("suppliers");
