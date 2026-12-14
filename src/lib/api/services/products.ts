import { createResource } from "../client";
import type { Product } from "../types";

export const productService = createResource<Product>("products");
