import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, ApiNotConfiguredError, apiRequest, buildUrl } from "@/lib/api";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("API client", () => {
  it("refuses to report success when no Laravel API address is configured", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    await expect(apiRequest("auth/login", { method: "POST", body: {} })).rejects.toBeInstanceOf(
      ApiNotConfiguredError,
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends requests to the address from the environment", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.test/api/v1/");
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
    vi.stubGlobal("fetch", fetchSpy);

    await apiRequest("products", { query: { page: 2, search: "" } });

    expect(fetchSpy.mock.calls[0]?.[0]).toBe("https://api.test/api/v1/products?page=2");
  });

  it("throws the backend's validation errors instead of resolving", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.test/api/v1");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ message: "Invalid data", errors: { email: ["Email is taken"] } }),
          { status: 422 },
        ),
      ),
    );

    const error = await apiRequest("auth/register", { method: "POST", body: {} }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fieldErrors["email"]).toEqual(["Email is taken"]);
  });

  it("joins base URL and path with exactly one slash", () => {
    expect(buildUrl("https://api.test/v1", "/orders")).toBe("https://api.test/v1/orders");
  });
});
