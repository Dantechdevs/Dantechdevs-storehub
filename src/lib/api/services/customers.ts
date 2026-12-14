import { createResource } from "../client";
import type { Customer } from "../types";

export const customerService = createResource<Customer>("customers");
