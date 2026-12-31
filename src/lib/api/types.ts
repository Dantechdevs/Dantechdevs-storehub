/**
 * Shapes the frontend expects from the Laravel API.
 * They are a proposal for the backend contract: adjust them once the real resources exist.
 */
export type Id = number | string;

export interface User {
  id: Id;
  name: string;
  email: string;
  phone?: string;
  role: "super_admin" | "business_owner" | "employee" | "customer";
  email_verified_at: string | null;
}

export interface AuthSession {
  token: string;
}

export interface Business {
  id: Id;
  name: string;
  slug: string;
  category: string;
  country: string;
  currency: string;
  status: "pending" | "active" | "suspended";
  created_at: string;
}

export interface Category {
  id: Id;
  name: string;
}

export interface Product {
  id: Id;
  name: string;
  sku: string;
  description: string | null;
  /** Money arrives as a string such as "180.00". */
  selling_price: string;
  cost_price: string;
  category_id: Id | null;
  image_url?: string | null;
  /** Set on products that come in sizes or colours. */
  base_name?: string | null;
  /** Pharmacy: sold only at the till, with a prescription reference. */
  prescription_only?: boolean;
  variant_of?: Id | null;
  size?: string | null;
  colour?: string | null;
}

export interface Customer {
  id: Id;
  name: string;
  email: string;
  phone?: string;
  orders_count: number;
  total_spent: number;
}

export interface OrderItem {
  product_id: Id;
  name: string;
  quantity: number;
  unit_price: string;
  line_total: string;
}

export interface Order {
  id: Id;
  order_number: string;
  customer_id: Id | null;
  items?: OrderItem[];
  total: string;
  currency_code: string;
  status: "pending" | "completed" | "cancelled";
  payment_status: "unpaid" | "paid";
  created_at: string;
}

export interface StockMovement {
  id: Id;
  type: "receipt" | "adjustment" | "sale" | "return";
  quantity: number;
  balance_after: number;
  note: string | null;
  created_at: string;
}

export interface Payment {
  id: Id;
  amount: string;
  status: "pending" | "success" | "failed";
  receipt: string | null;
}

export interface SubscriptionPlan {
  id: Id;
  code: "starter" | "business" | "professional";
  name: string;
  price: string;
  currency_code: string;
  features?: string[] | null;
  ai_monthly_limit?: number;
}

export interface Subscription {
  id: Id;
  plan: SubscriptionPlan;
  period_start: string;
  period_end: string;
}

export interface Invoice {
  id: Id;
  number: string;
  amount: string;
  currency_code: string;
  due_at: string;
  paid_at: string | null;
}

export interface AiMessage {
  id: Id;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface AiConversation {
  id: Id;
  title: string;
  updated_at: string;
}

export interface ReportSummary {
  from: string;
  to: string;
  sales_total: number;
  orders_count: number;
  gross_profit: number;
  series: { date: string; value: number }[];
}

export interface ContactMessageInput {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

export interface Location {
  id: Id;
  name: string;
}

export interface StockLevel {
  id: Id;
  product_id: Id;
  location_id: Id;
  quantity: number;
  reorder_level: number;
}
