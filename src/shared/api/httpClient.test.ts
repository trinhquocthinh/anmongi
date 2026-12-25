import { describe, expect, it, vi } from "vitest";
import { ApiError } from "./ApiError";
import { createHttpClient } from "./httpClient";
import { NetworkError } from "./NetworkError";

const identitySchema = {
  parse(input: unknown): { ok: boolean } {
    if (
      typeof input === "object" &&
      input !== null &&
      "ok" in input &&
      typeof (input as { ok: unknown }).ok === "boolean"
    ) {
      return { ok: (input as { ok: boolean }).ok };
    }
    throw new Error("Thông tin bí mật không được lộ");
  },
};

function createJsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("createHttpClient", () => {
  it("chặn đường dẫn không bắt đầu bằng /api/ hoặc chứa ký tự nguy hiểm trước khi gọi fetch", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const request = createHttpClient({ fetch: fetchMock });

    const invalidPaths = [
      "https://evil.example/api/v1/kitchen/status",
      "http://localhost:3000/api/v1/kitchen/status",
      "//evil.example/api/v1/kitchen/status",
      "/api/../secret",
      "/api/v1/kitchen\\status",
      "/v1/kitchen/status",
    ];

    for (const badPath of invalidPaths) {
      await expect(
        request({ path: badPath, schema: identitySchema }),
      ).rejects.toThrow();
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("gửi credentials same-origin, Accept application/json và chỉ gửi Content-Type khi có body", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(createJsonResponse(200, { ok: true }))
      .mockResolvedValueOnce(createJsonResponse(200, { ok: true }));

    const request = createHttpClient({ fetch: fetchMock });

    await request({ path: "/api/v1/kitchen/status", schema: identitySchema });
    await request({
      path: "/api/v1/kitchen/profile",
      method: "POST",
      body: { servings: 2 },
      schema: identitySchema,
    });

    const firstInit = fetchMock.mock.calls[0]?.[1];
    const firstHeaders = new Headers(firstInit?.headers);
    expect(firstInit?.credentials).toBe("same-origin");
    expect(firstHeaders.get("accept")).toBe("application/json");
    expect(firstHeaders.get("content-type")).toBeNull();

    const secondInit = fetchMock.mock.calls[1]?.[1];
    const secondHeaders = new Headers(secondInit?.headers);
    expect(secondInit?.method).toBe("POST");
    expect(secondHeaders.get("content-type")).toBe("application/json");
    expect(secondInit?.body).toBe(JSON.stringify({ servings: 2 }));
  });

  it("trả undefined với phản hồi 204", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 204 }));
    const request = createHttpClient({ fetch: fetchMock });

    const result = await request({
      path: "/api/v1/kitchen/dishes/1",
      method: "DELETE",
      schema: null,
    });

    expect(result).toBeUndefined();
  });

  it("ném ApiError code null và không làm lộ nội dung hay stack khi JSON hoặc schema sai ở phản hồi 2xx", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response("<html>không phải json bí mật</html>", { status: 200 }),
      )
      .mockResolvedValueOnce(createJsonResponse(200, { wrong: "secret" }));

    const request = createHttpClient({ fetch: fetchMock });

    await expect(
      request({ path: "/api/v1/kitchen/status", schema: identitySchema }),
    ).rejects.toSatisfy((error: unknown) => {
      return (
        error instanceof ApiError &&
        error.code === null &&
        !error.message.includes("bí mật") &&
        !error.message.includes("html")
      );
    });

    await expect(
      request({ path: "/api/v1/kitchen/status", schema: identitySchema }),
    ).rejects.toSatisfy((error: unknown) => {
      return (
        error instanceof ApiError &&
        error.code === null &&
        !error.message.includes("bí mật") &&
        !error.message.includes("secret")
      );
    });
  });

  it("xử lý khoan dung phản hồi lỗi rỗng hoặc HTML từ proxy với code null", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response("<html>502 Bad Gateway</html>", { status: 502 }),
      );

    const request = createHttpClient({ fetch: fetchMock });

    await expect(
      request({ path: "/api/v1/kitchen/status", schema: identitySchema }),
    ).rejects.toSatisfy((error: unknown) => {
      return (
        error instanceof ApiError &&
        error.status === 502 &&
        error.code === null &&
        error.requestId === null
      );
    });
  });

  it("gọi onUnauthenticated khi gặp 401 và không chạm indexedDB, localStorage hay caches (BR-059)", async () => {
    const onUnauthenticated = vi.fn();
    const deleteDatabaseSpy = vi.fn();
    const originalIndexedDb = globalThis.indexedDB;
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: { deleteDatabase: deleteDatabaseSpy },
    });

    const clearSpy = vi.spyOn(Storage.prototype, "clear");
    const removeItemSpy = vi.spyOn(Storage.prototype, "removeItem");

    try {
      const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
        createJsonResponse(401, {
          error: {
            code: "ERR_UNAUTHENTICATED",
            message: "Bạn cần đăng nhập lại.",
            requestId: "11111111-1111-4111-8111-111111111111",
          },
        }),
      );

      const request = createHttpClient({
        fetch: fetchMock,
        onUnauthenticated,
      });

      await expect(
        request({ path: "/api/v1/kitchen/status", schema: identitySchema }),
      ).rejects.toBeInstanceOf(ApiError);

      expect(onUnauthenticated).toHaveBeenCalledTimes(1);
      expect(deleteDatabaseSpy).not.toHaveBeenCalled();
      expect(clearSpy).not.toHaveBeenCalled();
      expect(removeItemSpy).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(globalThis, "indexedDB", {
        configurable: true,
        value: originalIndexedDb,
      });
      clearSpy.mockRestore();
      removeItemSpy.mockRestore();
    }
  });

  it("chỉ gọi onKitchenNotFound khi 404 ERR_NOT_FOUND trên /api/v1/kitchen/* trừ /status và không gọi với ERR_DISH_NOT_FOUND", async () => {
    const onKitchenNotFound = vi.fn();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        createJsonResponse(404, {
          error: {
            code: "ERR_NOT_FOUND",
            message: "Không tìm thấy.",
            requestId: "22222222-2222-4222-8222-222222222222",
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse(404, {
          error: {
            code: "ERR_NOT_FOUND",
            message: "Không tìm thấy.",
            requestId: "33333333-3333-4333-8333-333333333333",
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse(404, {
          error: {
            code: "ERR_DISH_NOT_FOUND",
            message: "Không tìm thấy món ăn này trong sổ món của nhà mình.",
            requestId: "44444444-4444-4444-8444-444444444444",
          },
        }),
      );

    const request = createHttpClient({
      fetch: fetchMock,
      onKitchenNotFound,
    });

    await expect(
      request({ path: "/api/v1/kitchen/pantry", schema: identitySchema }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(onKitchenNotFound).toHaveBeenCalledTimes(1);

    await expect(
      request({ path: "/api/v1/kitchen/status", schema: identitySchema }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(onKitchenNotFound).toHaveBeenCalledTimes(1);

    await expect(
      request({ path: "/api/v1/kitchen/dishes/abc", schema: identitySchema }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(onKitchenNotFound).toHaveBeenCalledTimes(1);
  });

  it("giữ nguyên AbortError và bọc lỗi mất mạng thành NetworkError", async () => {
    const abortError = new DOMException("Đã hủy", "AbortError");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(abortError)
      .mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const request = createHttpClient({ fetch: fetchMock });

    await expect(
      request({ path: "/api/v1/kitchen/status", schema: identitySchema }),
    ).rejects.toBe(abortError);

    await expect(
      request({ path: "/api/v1/kitchen/status", schema: identitySchema }),
    ).rejects.toBeInstanceOf(NetworkError);
  });

  it("gộp headers tùy chọn nhưng không cho ghi đè Accept và Content-Type", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(createJsonResponse(200, { ok: true }));
    const request = createHttpClient({ fetch: fetchMock });
    const cmdId = "01950000-0000-7000-8000-000000000001";
    await request({
      path: "/api/v1/kitchen/planned-dishes/1?expectedVersion=1",
      method: "DELETE",
      body: { ok: true },
      headers: {
        "x-client-command-id": cmdId,
        accept: "text/plain",
        "CONTENT-TYPE": "text/plain",
      },
      schema: identitySchema,
    });
    const sent = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(sent.get("x-client-command-id")).toBe(cmdId);
    expect(sent.get("accept")).toBe("application/json");
    expect(sent.get("content-type")).toBe("application/json");
  });
});
