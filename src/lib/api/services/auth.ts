import { api } from "../client";
import { setAuthToken, setBusinessId, setBusinessRole } from "../token";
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
  business_type: string;
  password: string;
  password_confirmation: string;
}

function start(token: string, business: Business | undefined, role: string | null) {
  setAuthToken(token);
  setBusinessId(business?.id ?? null);
  setBusinessRole(role);
}

export const authService = {
  businessTypes: () => api.get<{ data: { key: string; label: string }[] }>("auth/business-types"),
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
    const first = data.businesses[0] as (Business & { pivot?: { role?: string } }) | undefined;
    start(data.token, first, first?.pivot?.role ?? null);
    return data;
  },
  async register(input: RegisterInput) {
    const { data } = await api.post<{ data: AuthSession & { business: Business } }>("auth/register", input);
    // Whoever registers a business is its owner.
    start(data.token, data.business, "owner");
    return data;
  },
  async logout() {
    try {
      await api.post<void>("auth/logout");
    } finally {
      setAuthToken(null);
      setBusinessId(null);
      setBusinessRole(null);
    }
  },
};
