import { api } from "../client";
import { setAuthToken, setBusinessId } from "../token";
import type { AuthSession, Business } from "../types";

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  business_name: string;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
}

function start(token: string, business: Business | undefined) {
  setAuthToken(token);
  setBusinessId(business?.id ?? null);
}

export const authService = {
  async login(input: LoginInput) {
    const { data } = await api.post<{
      data: AuthSession & {
        businesses: Business[];
        is_super_admin?: boolean;
        /** True for staff whose first password was chosen by someone else. */
        must_change_password?: boolean;
        email_verified?: boolean;
      };
    }>("auth/login", input);
    start(data.token, data.businesses[0]);
    return data;
  },
  async register(input: RegisterInput) {
    const { data } = await api.post<{ data: AuthSession & { business: Business } }>("auth/register", input);
    start(data.token, data.business);
    return data;
  },
  async logout() {
    try {
      await api.post<void>("auth/logout");
    } finally {
      setAuthToken(null);
      setBusinessId(null);
    }
  },
};
