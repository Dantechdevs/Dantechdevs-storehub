import { afterEach, expect, it, vi } from "vitest";

import { authService, getAuthToken, productService } from "@/lib/api";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

it("keeps the Laravel token and business, and reads its paginator", async () => {
  vi.stubEnv("VITE_API_BASE_URL", "https://api.test/api/v1");
  const fetchSpy = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { token: "t1", businesses: [{ id: 7 }] } })),
    )
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({ data: [], current_page: 1, last_page: 1, per_page: 20, total: 0 }),
      ),
    );
  vi.stubGlobal("fetch", fetchSpy);

  await authService.login({ email: "a@b.co", password: "password123" });
  const list = await productService.list();

  expect(getAuthToken()).toBe("t1");
  expect(fetchSpy.mock.calls[1]?.[1].headers["X-Business-ID"]).toBe("7");
  expect(list.meta.total).toBe(0);
});
