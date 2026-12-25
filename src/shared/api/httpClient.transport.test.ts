import { describe, expect, it, vi } from "vitest";
import { createHttpClient } from "./httpClient";
import { NetworkError } from "./NetworkError";

const identitySchema = { parse: (input: unknown) => input };

describe("createHttpClient: đường dẫn và lỗi đường truyền", () => {
  it.each([
    "/api/%2e%2e/internal/x",
    "/api/v1/%2E./x",
    "/api/v1/.\t./x",
    "/api/v1/../x",
  ])("chặn đường dẫn bị trình duyệt đổi khi chuẩn hóa: %j", async (path) => {
    const fetchSpy = vi.fn<typeof fetch>();
    const request = createHttpClient({ fetch: fetchSpy });
    await expect(request({ path, schema: identitySchema })).rejects.toThrow(
      "Đường dẫn API không hợp lệ.",
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("cho phép tham số truy vấn chứa dấu chấm lửng hoặc ://", async () => {
    const fetchSpy = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("{}", { status: 200 }));
    const request = createHttpClient({ fetch: fetchSpy });
    const path = "/api/v1/kitchen/dishes?q=canh..chua&ref=a://b";
    await request({ path, schema: identitySchema });
    expect(fetchSpy).toHaveBeenCalledWith(path, expect.anything());
  });

  it.each([200, 500])(
    "giữ nguyên AbortError khi hủy lúc đang đọc nội dung phản hồi %i",
    async (status) => {
      const abortError = new DOMException("Đã hủy", "AbortError");
      const body = new ReadableStream({
        start(controller) {
          controller.error(abortError);
        },
      });
      const request = createHttpClient({
        fetch: vi
          .fn<typeof fetch>()
          .mockResolvedValue(new Response(body, { status })),
      });
      await expect(
        request({ path: "/api/v1/kitchen/x", schema: identitySchema }),
      ).rejects.toBe(abortError);
    },
  );

  it("báo mất mạng khi kết nối đứt giữa lúc đọc phản hồi thành công", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.error(new TypeError("network error"));
      },
    });
    const request = createHttpClient({
      fetch: vi.fn<typeof fetch>().mockResolvedValue(new Response(body)),
    });
    await expect(
      request({ path: "/api/v1/kitchen/x", schema: identitySchema }),
    ).rejects.toBeInstanceOf(NetworkError);
  });
});
