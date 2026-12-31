import type { Locator } from "@playwright/test";
import type { QueueRecord } from "../src/shared/offline/indexedDbQueue";
type MeasuredWindow = Window & { sitMeasurement?: Promise<number> };

export async function measureTouch(
  target: Locator,
  match: { label?: string; itemId?: string },
) {
  await target.evaluate((element, expected) => {
    (window as MeasuredWindow).sitMeasurement = new Promise<number>(
      (resolve, reject) => {
        element.addEventListener(
          "pointerdown",
          () => {
            const start = performance.now();
            const open = indexedDB.open("anmongi-offline", 1);
            open.onerror = () => reject(new Error("Không mở được hàng đợi đo"));
            open.onsuccess = () => {
              const db = open.result;
              const check = () => {
                const tx = db.transaction("commands");
                const request = tx.objectStore("commands").getAll();
                tx.onerror = () => {
                  db.close();
                  reject(new Error("Không đọc được hàng đợi đo"));
                };
                tx.oncomplete = () => {
                  const committed = (request.result as QueueRecord[]).some(
                    ({ command }) =>
                      command.type === "SHOPPING_ITEM_ADD"
                        ? command.payload.label === expected.label
                        : command.type === "SHOPPING_ITEM_SET_BOUGHT" &&
                          command.payload.itemId === expected.itemId,
                  );
                  const changed = expected.label
                    ? [...document.querySelectorAll("strong")].some(
                        (e) => e.textContent === expected.label,
                      )
                    : !element.isConnected;
                  if (committed && changed) {
                    db.close();
                    resolve(performance.now() - start);
                  } else if (performance.now() - start > 5000) {
                    db.close();
                    reject(new Error("UI hoặc IndexedDB chưa cập nhật"));
                  } else requestAnimationFrame(check);
                };
              };
              requestAnimationFrame(check);
            };
          },
          { once: true },
        );
      },
    );
  }, match);
  await target.tap();
  return target
    .page()
    .evaluate(() => (window as MeasuredWindow).sitMeasurement!);
}
