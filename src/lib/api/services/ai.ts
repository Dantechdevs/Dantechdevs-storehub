import { api } from "../client";
import type { AiConversation, AiMessage, Id } from "../types";

/** AI runs on the backend; the browser never holds an AI provider key. */
export const aiService = {
  conversations: () => api.get<{ data: AiConversation[] }>("ai/conversations"),
  messages: (conversationId: Id) =>
    api.get<{ data: AiMessage[] }>(`ai/conversations/${conversationId}/messages`),
  send: (input: { conversation_id?: Id; message: string }) =>
    api.post<{ data: { conversation: AiConversation; reply: AiMessage } }>("ai/chat", input),
  writeProductDescription: (input: { product_name: string; details?: string; tone?: string }) =>
    api.post<{ data: { description: string } }>("ai/product-writer", input),
  marketingCopy: (input: { goal: string; channel: string; product_ids?: Id[] }) =>
    api.post<{ data: { copy: string } }>("ai/marketing", input),
  salesInsights: (range: { from: string; to: string }) =>
    api.get<{ data: { insights: string[] } }>("ai/sales-insights", range),
  inventoryAdvice: () => api.get<{ data: { advice: string[] } }>("ai/inventory-advice"),
};
