import { expect, test } from "@playwright/test";
import {
  accountsURL,
  assertPrivate,
  historyClean,
  session,
  signIn,
  sitURL,
} from "./sitSession";

const secret = "Hạt cá hồi";
const draft = (text: string) =>
  `/shopping-list?${new URLSearchParams({ prefillText: text })}`;

test("TC-084 trang chào và hai đường đăng nhập giữ kín điền sẵn", async ({
  page,
  context,
}) => {
  const seen: string[] = [];
  context.on("request", (request) => {
    if (new URL(request.url()).origin !== sitURL)
      seen.push(request.url(), request.postData() ?? "");
  });
  const response = await page.goto(draft(secret));
  expect(response?.status(), "Không tải được trang chào").toBe(200);
  expect(await response?.headerValue("x-robots-tag")).toBe("noindex, nofollow");
  assertPrivate(await response!.text(), secret);
  const start = await context.request.get(
    `${sitURL}/api/auth/start?${new URLSearchParams({ returnTo: draft(secret) })}`,
    { maxRedirects: 0 },
  );
  expect(start.status()).toBe(302);
  expect(
    new URL(start.headers().location!).origin === accountsURL,
    "Sai host SSO",
  ).toBe(true);
  assertPrivate(start.headers().location!, secret);
  const redirect = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/auth/start" && r.status() === 302,
  );
  await page
    .getByRole("link", { name: "Đăng nhập bằng Google", exact: true })
    .click();
  const welcomeStart = await redirect;
  assertPrivate((await welcomeStart.headerValue("location")) ?? "", secret);
  // Accounts chuyển tiếp sang Google; soi mọi request rời khỏi anmongi.
  await page.waitForURL((url) => url.origin !== sitURL, {
    waitUntil: "commit",
  });
  expect(
    seen.some((text) => text.startsWith(`${accountsURL}/authorize`)),
    "Chưa quan sát request sang accounts",
  ).toBe(true);
  for (const text of seen) assertPrivate(text, secret);
});

for (const [name, input, output] of [
  ["xuống dòng và tham số thừa", "Hạt\ncá  hồi", secret],
  ["250 ký tự cắt còn 200", "á".repeat(250), "á".repeat(200)],
]) {
  test(`TC-085 ${name}`, async ({ browser }) => {
    const { context, page } = await session(browser, "a");
    let writes = 0;
    context.on("request", (r) => {
      if (
        r.method() === "POST" &&
        /\/(shopping-items|capture-commands)(?:[/?]|$)/.test(r.url())
      )
        writes++;
    });
    try {
      await signIn(page);
      await page.goto(`${draft(input!)}&foo=bar`);
      await expect(
        page
          .getByRole("region", { name: "Bản nháp đi chợ" })
          .locator("p")
          .first(),
      ).toHaveText(output!);
      const prefillInURL = () =>
        new URL(page.url()).searchParams.has("prefillText");
      expect(prefillInURL(), "URL còn prefillText").toBe(false);
      await historyClean(page, output!);
      await page.reload();
      await expect(
        page.getByLabel("Đồ cần mua", { exact: true }),
      ).toBeEnabled();
      await expect(
        page.getByRole("region", { name: "Bản nháp đi chợ" }),
      ).toHaveCount(0);
      expect(prefillInURL(), "F5 còn prefillText trên URL").toBe(false);
      await historyClean(page, output!);
      expect(writes, "Điền sẵn đã tự ghi dữ liệu").toBe(0);
    } finally {
      await context.close();
    }
  });
}
