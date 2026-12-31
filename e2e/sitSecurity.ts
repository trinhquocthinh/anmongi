import https from "node:https";
import { isIP } from "node:net";
import { expect, type Page } from "@playwright/test";
import { sitURL } from "./sitSession";
import { addItem, cleanup, runLabel, shoppingItems } from "./sitShopping";
import { queueRecords } from "./sitQueue";

export const auditPaths = [
  "/api/docs",
  "/dev",
  "/api/dev",
  "/api/openapi.json",
  "/api/v1/kitchen/docs",
];
export const webCalendarPaths = ["/calendar.ics", "/today.ics"];
export const apiCalendarPath = "/api/v1/kitchen/calendar.ics";
export const screenPaths = [
  "/",
  "/today",
  "/planned-dishes",
  "/pantry",
  "/shopping-list",
  "/settings",
  "/settings/kitchen-profile",
  "/onboarding",
  "/dishes",
  "/capture/review",
  "/E2E-T3-not-found",
];

export function tailscaleStatus(pathname: string): Promise<number> {
  const ip = process.env.SIT_TAILSCALE_IP;
  if (!ip || isIP(ip) === 0)
    throw new Error("Cần SIT_TAILSCALE_IP hợp lệ để kiểm đường nội bộ.");
  return new Promise((resolve, reject) => {
    const request = https.get(
      new URL(pathname, sitURL),
      {
        rejectUnauthorized: true,
        lookup: (_hostname, options, callback) => {
          if (options.all) callback(null, [{ address: ip, family: isIP(ip) }]);
          else callback(null, ip, isIP(ip));
        },
      },
      (response) => {
        response.resume();
        resolve(response.statusCode ?? 0);
      },
    );
    request.setTimeout(15_000, () =>
      request.destroy(new Error("Hết giờ kiểm Tailscale")),
    );
    request.on("error", () =>
      reject(new Error("Không kết nối được Tailscale với TLS hợp lệ.")),
    );
  });
}

/** Thêm khi có mạng, đánh dấu đã mua, thêm khi mất mạng rồi gửi bù. */
export async function shoppingFlow(page: Page) {
  const context = page.context();
  const label = runLabel();
  const saved = async () =>
    (await shoppingItems(context)).filter((i) => i.label.startsWith(label));
  try {
    await page.goto("/shopping-list");
    await addItem(page, label);
    await expect.poll(async () => (await saved()).length).toBe(1);
    await page
      .getByRole("checkbox", { name: `Đã mua ${label}`, exact: true })
      .click();
    await expect.poll(async () => (await saved())[0]?.status).toBe("BOUGHT");
    await context.setOffline(true);
    await addItem(page, `${label}-ngoại-tuyến`);
    await context.setOffline(false);
    await expect.poll(async () => (await saved()).length).toBe(2);
    await expect.poll(async () => (await queueRecords(page)).length).toBe(0);
  } finally {
    await cleanup(context, label);
  }
}

export async function noCalendarLinks(page: Page) {
  expect(
    await page.locator("a[href]").evaluateAll((links) =>
      links.some((link) => {
        const href = link.getAttribute("href") ?? "";
        return /^webcal:/i.test(href) || /\.ics(?:[?#]|$)/i.test(href);
      }),
    ),
    "Có liên kết lịch bị cấm",
  ).toBe(false);
}

export async function waitForWorker(page: Page) {
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return registration?.active?.state === "activated";
  });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

export async function countApiCache(page: Page) {
  return page.evaluate(async () => {
    let count = 0;
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      count += (await cache.keys()).filter((r) =>
        new URL(r.url).pathname.startsWith("/api/v1/"),
      ).length;
    }
    return count;
  });
}
