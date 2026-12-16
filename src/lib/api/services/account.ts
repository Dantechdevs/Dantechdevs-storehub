import { api } from "../client";

export interface ResetPasswordInput {
  token: string;
  email: string;
  password: string;
  password_confirmation: string;
}

export interface ChangePasswordInput {
  current_password: string;
  password: string;
  password_confirmation: string;
}

type Message = { message: string };

export const accountService = {
  forgotPassword: (email: string) => api.post<Message>("auth/forgot-password", { email }),
  resetPassword: (input: ResetPasswordInput) => api.post<Message>("auth/reset-password", input),
  changePassword: (input: ChangePasswordInput) => api.post<Message>("auth/change-password", input),
  resendVerification: () => api.post<Message>("auth/resend-verification"),
};
