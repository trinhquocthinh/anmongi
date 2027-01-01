import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";

export const sitURL = new URL(
  process.env.SIT_BASE_URL ?? "https://anmongi-sit.toniboy.io.vn",
).origin;
export const accountsURL = "https://accounts-sit.toniboy.io.vn";
export const anpurrURL = "https://anpurr-sit.toniboy.io.vn";
type Cookies = Awaited<ReturnType<BrowserContext["cookies"]>>;

export async function accountCookies(
  account: "a" | "b",
  anpurr = false,
): Promise<Cookies> {
  try {
    if (!process.env.SIT_AUTH_DIR) throw new Error();
    const dir = await realpath(process.env.SIT_AUTH_DIR);
    const root = await realpath(process.cwd());
    const relative = path.relative(root, dir);
    if (!relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
      throw new Error();
    const state = JSON.parse(
      await readFile(path.join(dir, `${account}.json`), "utf8"),
    ) as { cookies: Cookies };
    const hosts = [
      new URL(accountsURL).hostname,
      ...(anpurr ? [new URL(anpurrURL).hostname] : []),
    ];
    const cookies = state.cookies.filter((cookie) =>
      hosts.includes(cookie.domain),
    );
    if (
      !cookies.some(
        (c) => c.domain === hosts[0] && c.name === "__Host-famizi_central",
      )
    )
      throw new Error();
    return cookies;
  } catch {
    throw new Error(
      `Thiếu phiên ${account.toUpperCase()}: đặt SIT_AUTH_DIR ngoài repo và chạy sitLogin.mjs ${account}.`,
    );
  }
}

// SIT cho 20 lượt đăng nhập mỗi phút; cả bộ test dùng chung một IP nên có thể chạm trần.
async function openStart(page: Page, url: string) {
  for (let attempt = 0; ; attempt++) {
    const response = await page.goto(url);
    if (response?.status() !== 429 || attempt === 2) return;
    const seconds = Number(response.headers()["retry-after"]) || 60;
    const wait = (Math.min(seconds, 60) + 1) * 1000;
    test.setTimeout(test.info().timeout + wait);
    await page.waitForTimeout(wait);
  }
}

export async function signIn(
  page: Page,
  returnTo = "/shopping-list",
  origin = sitURL,
) {
  try {
    await openStart(
      page,
      `${origin}/api/auth/start?${new URLSearchParams({ returnTo })}`,
    );
    await page.waitForURL(
      (url) => url.origin === origin && !url.pathname.startsWith("/api/"),
    );
    const response = await page.context().request.get(`${origin}/api/v1/me`);
    expect(response.status(), "SSO chưa tạo phiên ứng dụng").toBe(200);
    const me = (await response.json()) as {
      accountId: string;
      household?: { householdId: string; status: string } | null;
    };
    expect(
      typeof me.accountId === "string" && me.accountId.length > 0,
      "Thiếu định danh phiên",
    ).toBe(true);
    if (origin === sitURL) await expect(page.locator("#root")).not.toBeEmpty();
    return me;
  } catch {
    throw new Error("SSO thất bại; kiểm tra phiên lưu và trạng thái SIT.");
  }
}

export async function session(
  browser: Browser,
  account: "a" | "b",
  anpurr = false,
) {
  const cookies = await accountCookies(account, anpurr);
  const context = await browser.newContext({
    baseURL: sitURL,
    serviceWorkers: "allow",
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });
  await context.addCookies(cookies);
  const page = await context.newPage();
  return { context, page };
}

export async function switchAccount(
  context: BrowserContext,
  account: "a" | "b",
) {
  await context.clearCookies({ domain: new URL(accountsURL).hostname });
  await context.clearCookies({
    domain: new URL(sitURL).hostname,
    name: "__Host-famizi_session",
  });
  await context.addCookies(await accountCookies(account));
}

export function assertPrivate(text: string, secret: string) {
  const variants = [
    "prefillText",
    secret,
    encodeURIComponent(secret),
    new URLSearchParams({ x: secret }).toString().slice(2),
  ];
  let decoded = text;
  for (let i = 0; i < 3; i++) {
    expect(
      variants.some((v) => decoded.toLowerCase().includes(v.toLowerCase())),
      "Lộ nội dung điền sẵn",
    ).toBe(false);
    try {
      decoded = decodeURIComponent(decoded.replaceAll("+", " "));
    } catch {
      break;
    }
  }
}

export async function historyClean(page: Page, text: string) {
  const state = await page.evaluate(() => JSON.stringify(history.state));
  assertPrivate(state ?? "", text);
}
