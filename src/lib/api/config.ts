/**
 * The Laravel API address comes from the environment, never from code.
 * Set VITE_API_BASE_URL in .env (see .env.example), e.g. https://api.example.com/api/v1
 */
export function getApiBaseUrl(): string | null {
  const raw: unknown = import.meta.env["VITE_API_BASE_URL"];
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().replace(/\/+$/, "");
  return trimmed === "" ? null : trimmed;
}

export function isApiConfigured(): boolean {
  return getApiBaseUrl() !== null;
}
