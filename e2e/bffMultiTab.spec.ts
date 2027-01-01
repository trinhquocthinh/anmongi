import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
  type Response,
} from "@playwright/test";
import { accountsURL, assertPrivate, session, sitURL } from "./sitSession";

const text = "á".repeat(200);
const returnTo = `/shopping-list?prefillText=${text}`;
const flowCookies = async (context: BrowserContext) =>
  (await context.cookies(sitURL)).filter((c) =>
    c.name.startsWith("__Host-famizi_oauth_"),
  );
const startURL = (destination: string) =>
  `${sitURL}/api/auth/start?${new URLSearchParams({ returnTo: destination })}`;

test("TC-125 hai tab giữ riêng cookie và callback về đúng điền sẵn", async ({
  browser,
}) => {
  const { context, page: a } = await session(browser, "a");
  const b = await context.newPage();
  const requests: string[] = [];
  context.on("request", (r) => {
    if (new URL(r.url()).origin === accountsURL)
      requests.push(r.url(), r.postData() ?? "");
  });
  const gates = await holdAuthorize([a, b]);
  try {
    const navA = a.goto(startURL(returnTo));
    await expect.poll(() => gates.count()).toBe(1);
    const navB = b.goto(startURL("/today"));
    await expect.poll(() => gates.count()).toBe(2);
    const cookies = await flowCookies(context);
    expect(cookies.length).toBe(2);
    expect(new Set(cookies.map((c) => c.name)).size).toBe(2);
    for (const c of cookies)
      expect(
        Buffer.byteLength(c.name + c.value),
        "Cookie BFF quá lớn",
      ).toBeLessThan(1350);
    const callbackA = a.waitForResponse(isCallback);
    const callbackB = b.waitForResponse(isCallback);
    gates.release();
    await Promise.all([navA, navB]);
    await checkCallback(await callbackA, returnTo);
    await checkCallback(await callbackB, "/today");
    await expect(
      a.getByRole("region", { name: "Bản nháp đi chợ" }).locator("p").first(),
    ).toHaveText(text);
    await b.waitForURL(
      (url) => url.origin === sitURL && url.pathname === "/today",
    );
    expect(requests.length).toBeGreaterThan(0);
    for (const request of requests) assertPrivate(request, text);
  } finally {
    gates.release();
    await context.close();
  }
});

// Dùng CDP: context.route không thấy request sinh ra từ chuyển hướng 302.
async function holdAuthorize(pages: Page[]) {
  let count = 0;
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  for (const page of pages) {
    const client = await page.context().newCDPSession(page);
    client.on("Fetch.requestPaused", ({ requestId }) => {
      count++;
      void gate
        .then(() => client.send("Fetch.continueRequest", { requestId }))
        .catch(() => undefined);
    });
    await client.send("Fetch.enable", {
      patterns: [{ urlPattern: `${accountsURL}/authorize*` }],
    });
  }
  return { count: () => count, release };
}

function isCallback(response: Response) {
  return (
    new URL(response.url()).origin === sitURL &&
    new URL(response.url()).pathname === "/api/auth/callback"
  );
}

async function checkCallback(response: Response, expected: string) {
  expect(response.status()).toBe(302);
  const location = await response.headerValue("location");
  expect(
    location !== null && decodeURI(location) === decodeURI(expected),
    "Callback sai returnTo",
  ).toBe(true);
}

async function collectFlows(browser: Browser) {
  const collected: Awaited<ReturnType<BrowserContext["cookies"]>> = [];
  for (let i = 0; i < 4; i++) {
    const context = await browser.newContext();
    try {
      const response = await context.request.get(startURL("/today"), {
        maxRedirects: 0,
      });
      expect(response.status()).toBe(302);
      const cookies = await flowCookies(context);
      expect(cookies.length).toBe(1);
      collected.push(...cookies);
    } finally {
      await context.close();
    }
  }
  return collected;
}

test("TC-125 start thu gom bốn cookie hợp lệ còn tối đa ba", async ({
  browser,
  context,
}) => {
  await context.addCookies(await collectFlows(browser));
  expect((await flowCookies(context)).length).toBe(4);
  const response = await context.request.get(startURL("/today"), {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
  const cookies = await flowCookies(context);
  expect(cookies.length).toBeGreaterThan(0);
  expect(cookies.length).toBeLessThanOrEqual(3);
});
