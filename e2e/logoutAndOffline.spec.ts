import { isDeepStrictEqual } from "node:util";
import { expect, test, type Page, type Request } from "@playwright/test";
import {
  anpurrURL,
  assertPrivate,
  historyClean,
  session,
  signIn,
  sitURL,
  switchAccount,
} from "./sitSession";
import { addItem, cleanup, runLabel, shoppingItems } from "./sitShopping";
import { insertRecord, queueRecords } from "./sitQueue";
import { dormantRecord, identityB, logoutUI } from "./sitLogout";
import { runOfflinePerformance } from "./sitPerformance";

const syncSettleMs = 2_500;
const prefillText = "E2E-T3-riêng";

test("TC-117 đăng xuất cục bộ giữ accounts, anpurr và phân vùng B", async ({
  browser,
}) => {
  const b = await identityB(browser);
  const { context, page } = await session(browser, "a", true);
  const clearSiteData: boolean[] = [];
  context.on("response", (r) =>
    clearSiteData.push("clear-site-data" in r.headers()),
  );
  try {
    const a = await signIn(page);
    expect(a.accountId !== b.accountId, "A và B trùng tài khoản").toBe(true);
    expect(
      Boolean(a.household?.householdId && b.household?.householdId),
      "Cần hai tài khoản có Bếp nhà",
    ).toBe(true);
    const anpurr = await context.newPage();
    await signIn(anpurr, "/", anpurrURL);
    expect(
      (await context.request.get(`${anpurrURL}/api/v1/me`)).status(),
      "Phiên anpurr trước đăng xuất",
    ).toBe(200);
    const own = dormantRecord(a.accountId, a.household!.householdId);
    const other = dormantRecord(b.accountId, b.household!.householdId);
    await insertRecord(page, own);
    await insertRecord(page, other);
    await page.goto(`/shopping-list?${new URLSearchParams({ prefillText })}`);
    await expect(page.getByLabel("Đồ cần mua", { exact: true })).toBeEnabled();
    await logoutUI(page);
    const records = await queueRecords(page);
    expect(
      records.some((r) => r.accountId === a.accountId),
      "Còn dữ liệu A",
    ).toBe(false);
    // So sánh ra boolean để log không in định danh khi đỏ.
    expect(
      isDeepStrictEqual(
        records.filter((r) => r.accountId === b.accountId),
        [other],
      ),
      "Phân vùng B bị đổi",
    ).toBe(true);
    await previousEntryClean(page);
    expect(clearSiteData.length).toBeGreaterThan(0);
    expect(clearSiteData.some(Boolean), "Có Clear-Site-Data trong luồng").toBe(
      false,
    );
    expect(
      (await context.request.get(`${anpurrURL}/api/v1/me`)).status(),
      "Phiên anpurr sau đăng xuất",
    ).toBe(200);
    expect(
      (await signIn(page)).accountId === a.accountId,
      "Accounts không giữ SSO",
    ).toBe(true);
  } finally {
    await context.close();
  }
});

test("TC-118 401 giữ PENDING, B cách ly và A xả đúng một lần", async ({
  browser,
}) => {
  const { context, page } = await session(browser, "a");
  const label = runLabel();
  try {
    const a = await signIn(page);
    await expect(page.getByLabel("Đồ cần mua", { exact: true })).toBeEnabled();
    await context.setOffline(true);
    await addItem(page, label);
    await expect.poll(async () => (await queueRecords(page)).length).toBe(1);
    const record = (await queueRecords(page))[0]!;
    await context.clearCookies({
      domain: new URL(sitURL).hostname,
      name: "__Host-famizi_session",
    });
    const denied = page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/api/v1/me" && r.status() === 401,
    );
    await context.setOffline(false);
    expect((await denied).status(), "Chưa chứng minh được 401").toBe(401);
    // Chờ qua lượt gửi hẹn giờ 1 giây để ứng dụng xử lý xong 401.
    await page.waitForTimeout(syncSettleMs);
    expect((await queueRecords(page))[0]?.state).toBe("PENDING");
    await verifyOtherAccount(
      page,
      record.command.clientCommandId,
      a.accountId,
      label,
    );
    await drainAsOwner(page, record.command.clientCommandId, a.accountId);
    expect(
      (await shoppingItems(context)).filter((i) => i.label === label),
    ).toHaveLength(1);
  } finally {
    try {
      await switchAccount(context, "a");
      await signIn(page);
      await cleanup(context, label);
    } finally {
      await context.close();
    }
  }
});

// Quay lại đúng mục lịch sử từng nhận chữ điền sẵn; trang chào luôn có state mới.
async function previousEntryClean(page: Page) {
  await page.goBack();
  await page.waitForURL((url) => url.pathname === "/shopping-list");
  await expect(
    page.getByRole("link", { name: "Đăng nhập bằng Google", exact: true }),
  ).toBeVisible();
  await historyClean(page, prefillText);
  assertPrivate(page.url(), prefillText);
  assertPrivate(await page.content(), prefillText);
}

async function drainAsOwner(page: Page, commandId: string, accountA: string) {
  await switchAccount(page.context(), "a");
  const accepted = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/v1/capture-commands" &&
      r.request().postData()?.includes(commandId) === true,
  );
  expect((await signIn(page)).accountId === accountA, "Chưa trở lại A").toBe(
    true,
  );
  const response = await accepted;
  expect(response.status()).toBe(200);
  const result = (await response.json()) as {
    status: string;
    clientCommandId: string;
  };
  expect(result.status).toBe("ACCEPTED");
  expect(result.clientCommandId === commandId, "Sai mã lệnh").toBe(true);
  await expect.poll(async () => (await queueRecords(page)).length).toBe(0);
}

async function verifyOtherAccount(
  page: Page,
  commandId: string,
  accountA: string,
  label: string,
) {
  const context = page.context();
  let leaked = false;
  const observe = (r: Request) => {
    if (
      new URL(r.url()).pathname === "/api/v1/capture-commands" &&
      r.postData()?.includes(commandId)
    )
      leaked = true;
  };
  context.on("request", observe);
  try {
    await switchAccount(context, "b");
    const b = await signIn(page);
    expect(b.accountId !== accountA, "B chưa đăng nhập thật").toBe(true);
    await expect(page.getByLabel("Đồ cần mua", { exact: true })).toBeEnabled();
    await expect(page.getByText(label, { exact: true })).toHaveCount(0);
    await expect(page.getByText("Chờ gửi", { exact: true })).toHaveCount(0);
    expect(
      (await queueRecords(page)).some(
        (r) => r.command.clientCommandId === commandId && r.state === "PENDING",
      ),
      "Mất hàng đợi A",
    ).toBe(true);
    await page.waitForTimeout(syncSettleMs);
    expect(leaked, "B đã gửi lệnh A").toBe(false);
  } finally {
    context.off("request", observe);
  }
}

test("NFT-03 ngoại tuyến 20 món, 5 tick và 2 thêm ở 360px", async ({
  browser,
}) => {
  await runOfflinePerformance(browser);
});
