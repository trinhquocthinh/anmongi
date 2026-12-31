import { expect, test } from "@playwright/test";
import { session, signIn, sitURL } from "./sitSession";
import {
  auditPaths,
  apiCalendarPath,
  webCalendarPaths,
  countApiCache,
  noCalendarLinks,
  screenPaths,
  shoppingFlow,
  tailscaleStatus,
  waitForWorker,
} from "./sitSecurity";

test("TC-139 đường công khai khóa tài liệu và dev", async ({ request }) => {
  for (const pathname of auditPaths) {
    const response = await request.get(pathname, { maxRedirects: 0 });
    expect.soft(response.status(), `Đường công khai ${pathname}`).toBe(404);
  }
});

test("TC-139 .ics không phiên bị khóa và trang chào không liên kết lịch", async ({
  request,
  page,
}) => {
  for (const pathname of webCalendarPaths) {
    const response = await request.get(pathname, { maxRedirects: 0 });
    expect.soft(response.status(), `Lịch công khai ${pathname}`).toBe(404);
  }
  // Backend chặn phiên trước khi định tuyến: đường lịch phải y như đường không tồn tại.
  const [calendar, missing] = await Promise.all(
    [apiCalendarPath, "/api/v1/kitchen/e2e-t3-khong-ton-tai"].map((pathname) =>
      request.get(pathname, { maxRedirects: 0 }),
    ),
  );
  expect.soft(calendar!.status(), "Lịch API không phiên").toBe(401);
  expect.soft(missing!.status(), "Đường API không tồn tại").toBe(401);
  await page.goto("/");
  await noCalendarLinks(page);
});

test("TC-139 đường Tailscale mở bốn API, khóa dev với TLS thật", async () => {
  for (const pathname of auditPaths)
    expect
      .soft(await tailscaleStatus(pathname), `Tailscale ${pathname}`)
      .toBe(pathname === "/dev" ? 404 : 200);
});

test("TC-139 .ics có phiên vẫn bị khóa", async ({ browser }) => {
  const { context, page } = await session(browser, "a");
  try {
    await signIn(page);
    for (const pathname of [...webCalendarPaths, apiCalendarPath]) {
      const response = await context.request.get(
        new URL(pathname, sitURL).href,
        { maxRedirects: 0 },
      );
      expect.soft(response.status(), `Lịch có phiên ${pathname}`).toBe(404);
    }
    await noCalendarLinks(page);
  } finally {
    await context.close();
  }
});

test("TC-139 mọi màn chỉ gọi cùng host, noindex và không cache API", async ({
  browser,
}) => {
  const { context, page } = await session(browser, "a");
  try {
    const external: boolean[] = [];
    const responses: { valid: boolean; path: string }[] = [];
    context.on("response", (r) => {
      const url = new URL(r.url());
      if (url.host === new URL(sitURL).host)
        responses.push({
          valid: r.headers()["x-robots-tag"] === "noindex, nofollow",
          path: url.pathname,
        });
    });
    await signIn(page);
    context.on("request", (r) =>
      external.push(new URL(r.url()).host !== new URL(sitURL).host),
    );
    await page.reload();
    await waitForWorker(page);
    for (const pathname of screenPaths) {
      await page.goto(pathname);
      await expect(page.locator("#root")).not.toBeEmpty();
      await page.waitForLoadState("networkidle");
      await noCalendarLinks(page);
    }
    await shoppingFlow(page);
    expect(responses.length, "Chưa quan sát phản hồi ứng dụng").toBeGreaterThan(
      screenPaths.length,
    );
    expect(
      responses.filter((r) => !r.valid).map((r) => r.path),
      "Phản hồi thiếu noindex",
    ).toEqual([]);
    expect(external.some(Boolean), "Có request khác host").toBe(false);
    expect(await countApiCache(page), "Service worker đã cache API").toBe(0);
  } finally {
    await context.close();
  }
});
