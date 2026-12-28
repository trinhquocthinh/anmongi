// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { procurementErrorResponseSchema } from "@trinhquocthinh/contracts";
import { hasSession, safeReturnTo } from "./session";
import { startMock, type MockClient } from "./testClient";

let client: MockClient;
beforeEach(async () => {
  client = await startMock();
});
afterEach(async () => {
  await client.close();
});

describe("cổng trang chào", () => {
  it.each([
    "/",
    "/today?hello=1",
    "/planned-dishes/123",
    "/index.html",
    "/route.with.dot",
  ])("viết lại %s mà không redirect", async (path) => {
    const response = await client.request(path, {
      headers: { Accept: "text/html" },
    });
    expect(await response.text()).toBe("/welcome.html");
    expect(response.headers.get("location")).toBeNull();
  });
  it.each([
    "/welcome.html",
    "/@vite/client",
    "/src/main.tsx",
    "/node_modules/pkg",
    "/welcome-assets/welcome.js",
    "/robots.txt",
  ])("bỏ qua %s", async (path) => {
    const response = await client.request(path, {
      headers: { Accept: "text/html" },
    });
    expect(await response.text()).toBe(path);
  });
  it("chỉ áp dụng cho điều hướng HTML và nhận đúng cookie mock", async () => {
    expect(await (await client.request("/today")).text()).toBe("/today");
    expect(
      await (
        await client.request("/today", {
          method: "POST",
          headers: { Accept: "text/html" },
        })
      ).text(),
    ).toBe("/today");
    expect(
      await (
        await client.request("/today", {
          headers: { Accept: "text/html", Cookie: "anmongi_mock_session=1" },
        })
      ).text(),
    ).toBe("/today");
    expect(
      await (
        await client.request("/today", {
          headers: { Accept: "text/html", Cookie: "__Host-famizi_session=abc" },
        })
      ).text(),
    ).toBe("/welcome.html");
    const response = await client.request("/today", {
      method: "HEAD",
      headers: { Accept: "text/html" },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("x-test-url")).toBe("/welcome.html");
    expect(await response.text()).toBe("");
  });
  it("backend chỉ nhận cookie thật và để API đi tiếp", async () => {
    await client.close();
    client = await startMock(true);
    for (const cookie of [
      "",
      "anmongi_mock_session=1",
      "__Host-famizi_session=",
    ]) {
      expect(
        await (
          await client.request("/today", {
            headers: { Accept: "text/html", Cookie: cookie },
          })
        ).text(),
      ).toBe("/welcome.html");
    }
    expect(
      await (
        await client.request("/today", {
          headers: {
            Accept: "text/html",
            Cookie: "a=1; __Host-famizi_session=abc",
          },
        })
      ).text(),
    ).toBe("/today");
    expect(await (await client.request("/api/auth/start")).text()).toBe(
      "/api/auth/start",
    );
    expect(hasSession("__Host-famizi_session=   ", true)).toBe(false);
  });
});

describe("đăng nhập giả", () => {
  it.each([
    "//evil.test",
    "/\\evil.test",
    "https://evil.test",
    "javascript:alert(1)",
    "/a/..//evil.test",
    "/%2fevil.test",
    "/%5cevil.test",
    "/ok\nnext",
    "/ok%0d%0aevil",
    "/%zz",
  ])("chặn redirect %j", async (path) => {
    expect(safeReturnTo(path)).toBe("/today");
    const response = await client.request(
      `/api/auth/start?method=google&returnTo=${encodeURIComponent(path)}`,
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/today");
  });
  it("401, đăng nhập một lần bấm và đăng xuất", async () => {
    const unauth = await client.request("/api/v1/kitchen/status", {
      headers: { Accept: "text/html" },
    });
    expect(unauth.status).toBe(401);
    expect(
      procurementErrorResponseSchema.parse(await unauth.json()).error.code,
    ).toBe("ERR_UNAUTHENTICATED");
    const login = await client.request(
      "/api/auth/start?method=managed&returnTo=%2Fpantry%3Ftab%3Dall",
    );
    expect(login.status).toBe(302);
    expect(login.headers.get("location")).toBe("/pantry?tab=all");
    const cookie = login.headers.get("set-cookie")!;
    expect(cookie).toBe(
      "anmongi_mock_session=1; Path=/; HttpOnly; SameSite=Lax",
    );
    expect(
      (
        await client.request("/api/v1/kitchen/status", {
          headers: { Cookie: cookie.split(";")[0]! },
        })
      ).status,
    ).toBe(200);
    const logout = await client.request("/api/v1/sessions/current", {
      method: "DELETE",
      headers: { Cookie: "anmongi_mock_session=1" },
    });
    expect(logout.status).toBe(204);
    expect(logout.headers.get("set-cookie")).toContain("Max-Age=0");
    expect((await client.request("/api/v1/kitchen/status")).status).toBe(401);
  });
});
