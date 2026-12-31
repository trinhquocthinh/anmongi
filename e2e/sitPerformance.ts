import { expect, type Browser, type Page } from "@playwright/test";
import { cleanup, runLabel, seedItem, shoppingItems } from "./sitShopping";
import { session, signIn } from "./sitSession";
import { queueRecords } from "./sitQueue";
import { measureTouch } from "./sitMeasurement";

async function offlineActions(
  page: Page,
  items: { id: string; label: string }[],
  prefix: string,
) {
  const timings: number[] = [];
  for (const item of items.slice(0, 5)) {
    timings.push(
      await measureTouch(
        page.getByRole("checkbox", {
          name: `Đã mua ${item.label}`,
          exact: true,
        }),
        { itemId: item.id },
      ),
    );
  }
  for (let i = 0; i < 2; i++) {
    const label = `${prefix}-thêm-${i}`;
    await page.getByLabel("Đồ cần mua", { exact: true }).fill(label);
    timings.push(
      await measureTouch(
        page.getByRole("button", { name: "+ Thêm đồ cần mua", exact: true }),
        { label },
      ),
    );
  }
  return timings;
}

async function drainMeasured(page: Page) {
  await page.evaluate(() => {
    const measured = window as Window & { sitDrain?: Promise<number> };
    measured.sitDrain = new Promise<number>((resolve, reject) => {
      window.addEventListener(
        "online",
        () => {
          const start = performance.now();
          const open = indexedDB.open("anmongi-offline", 1);
          open.onsuccess = () => {
            const db = open.result;
            const poll = () => {
              const tx = db.transaction("commands");
              const request = tx.objectStore("commands").count();
              tx.oncomplete = () => {
                if (!request.result) {
                  db.close();
                  resolve(performance.now() - start);
                } else if (performance.now() - start > 10_000) {
                  db.close();
                  reject(new Error("Không xả hết hàng đợi"));
                } else requestAnimationFrame(poll);
              };
              tx.onerror = () => reject(new Error("Không đọc được hàng đợi"));
            };
            poll();
          };
          open.onerror = () => reject(new Error("Không mở được hàng đợi"));
        },
        { once: true },
      );
    });
  });
  await page.context().setOffline(false);
  return page.evaluate(
    () => (window as Window & { sitDrain?: Promise<number> }).sitDrain!,
  );
}

export async function runOfflinePerformance(browser: Browser) {
  const { context, page } = await session(browser, "a");
  const prefix = runLabel();
  try {
    await signIn(page);
    const items = [];
    for (let i = 0; i < 20; i++)
      items.push(await seedItem(context, `${prefix}-${i}`));
    await page.reload();
    await expect(
      page.getByRole("checkbox", {
        name: `Đã mua ${items[19]!.label}`,
        exact: true,
      }),
    ).toBeVisible();
    expect(
      (await shoppingItems(context)).filter(
        (i) => i.label.startsWith(prefix) && i.status === "OPEN",
      ),
    ).toHaveLength(20);
    await context.setOffline(true);
    const timings = await offlineActions(page, items, prefix);
    expect((await queueRecords(page)).length).toBe(7);
    const p75 = [...timings].sort((a, b) => a - b)[
      Math.ceil(timings.length * 0.75) - 1
    ]!;
    console.log(
      `NFT-03: ms=[${timings.map((n) => n.toFixed(1)).join(", ")}], p75=${p75.toFixed(1)}`,
    );
    const drainMs = await drainMeasured(page);
    console.log(`NFT-03: xả=${drainMs.toFixed(1)}ms`);
    expect(p75, "Phản hồi ngoại tuyến quá 150ms").toBeLessThanOrEqual(150);
    expect(drainMs, "Xả hàng đợi quá 3 giây").toBeLessThanOrEqual(3000);
    const saved = (await shoppingItems(context)).filter((i) =>
      i.label.startsWith(prefix),
    );
    expect(saved).toHaveLength(22);
    expect(new Set(saved.map((i) => i.label)).size).toBe(22);
    expect(saved.filter((i) => i.status === "BOUGHT")).toHaveLength(5);
  } finally {
    try {
      await cleanup(context, prefix);
    } finally {
      await context.close();
    }
  }
}
