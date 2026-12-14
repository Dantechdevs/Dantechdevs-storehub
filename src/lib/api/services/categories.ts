import { api, getList, type ListParams } from "../client";
import type { Category } from "../types";

export const categoryService = {
  list: (params?: ListParams) => getList<Category>("categories", params),
  create: (name: string) => api.post<{ data: Category }>("categories", { name }),
};
