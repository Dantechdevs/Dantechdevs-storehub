import { api } from "../client";

export interface PaymentAccount {
  account_type: "paybill" | "till";
  shortcode: string;
  till_number: string | null;
  environment: "sandbox" | "production";
  status: "pending" | "verified" | "disabled";
  verified_at: string | null;
}

export interface PaymentAccountState { active: PaymentAccount | null; pending: PaymentAccount | null }

export interface PaymentAccountInput {
  account_type: "paybill" | "till";
  shortcode: string;
  till_number: string;
  consumer_key: string;
  consumer_secret: string;
  passkey: string;
  environment: "sandbox" | "production";
}

type Reply = { data: PaymentAccountState };

export const paymentAccountService = {
  show: () => api.get<Reply>("payment-account"),
  save: (body: PaymentAccountInput) => api.put<Reply>("payment-account", body),
  test: (phone: string) => api.post<{ message: string }>("payment-account/test", { phone }),
  verify: () => api.post<Reply>("payment-account/verify"),
  disable: () => api.delete<Reply>("payment-account"),
};
