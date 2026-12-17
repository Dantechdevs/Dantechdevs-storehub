import { api } from "../client";
import type { Id } from "../types";

export interface AiUsage {
  used: number;
  limit: number;
  remaining: number;
  resets_at: string;
  tokens_this_month: number;
}
export interface AiTurn {
  role: "user" | "assistant";
  content: string;
}
type Reply = { data: { reply: string; usage: AiUsage } };

/** AI runs on the backend; the browser never holds an AI provider key. */
export const aiService = {
  usage: () => api.get<{ data: AiUsage }>("ai/usage"),
  chat: (input: { message: string; history: AiTurn[] }) => api.post<Reply>("ai/chat", input),
  productDescription: (input: { name: string; details?: string; tone: string }) =>
    api.post<Reply>("ai/product-description", input),
  marketingCopy: (input: { goal: string; channel: string; product_id?: Id }) =>
    api.post<Reply>("ai/marketing-copy", input),
};
