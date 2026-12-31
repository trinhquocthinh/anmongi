import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllGlobals());

it("handles only API fetches through the network without persistent caches", async () => {
  let listener:
    | ((event: {
        request: Request;
        respondWith(response: Promise<Response>): void;
      }) => void)
    | undefined;
  vi.stubGlobal(
    "addEventListener",
    (_type: string, handler: typeof listener) => {
      listener = handler;
    },
  );
  const response = new Response("network");
  const fetch = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetch);
  await import("./serviceWorker");
  const respondWith = vi.fn();
  const request = new Request("https://anmongi.test/api/v1/me");
  listener?.({ request, respondWith });
  expect(fetch).toHaveBeenCalledWith(request);
  await expect(respondWith.mock.calls[0]?.[0]).resolves.toBe(response);
  listener?.({
    request: new Request("https://anmongi.test/index.html"),
    respondWith,
  });
  // Điều hướng đăng nhập /api/auth/* phải do trình duyệt tự xử lý.
  const navigation = new Request("https://anmongi.test/api/auth/login");
  Object.defineProperty(navigation, "mode", { value: "navigate" });
  listener?.({ request: navigation, respondWith });
  expect(respondWith).toHaveBeenCalledTimes(1);
});
