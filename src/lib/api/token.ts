/**
 * Bearer token issued by the Laravel backend (Sanctum personal access token).
 * The frontend never creates its own sessions: Laravel is the only authentication system.
 */
const STORAGE_KEY = "storehub.auth.token";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token === null) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, token);
  } catch {
    // Storage can be blocked (private mode); the session then lasts for this page only.
  }
}

/** The business whose data is being managed; sent as X-Business-ID. */
const BUSINESS_KEY = "storehub.business.id";

export function getBusinessId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(BUSINESS_KEY);
  } catch {
    return null;
  }
}

export function setBusinessId(id: number | string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (id === null) window.localStorage.removeItem(BUSINESS_KEY);
    else window.localStorage.setItem(BUSINESS_KEY, String(id));
  } catch {
    // Storage can be blocked.
  }
}
