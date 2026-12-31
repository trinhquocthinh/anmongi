import type { Page } from "@playwright/test";
import type { QueueRecord } from "../src/shared/offline/indexedDbQueue";

export async function queueRecords(page: Page): Promise<QueueRecord[]> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("anmongi-offline", 1);
      open.onupgradeneeded = () =>
        open.result
          .createObjectStore("commands", { keyPath: "command.clientCommandId" })
          .createIndex("accountId", "accountId");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(new Error("Không mở được hàng đợi"));
    });
    try {
      return await new Promise<QueueRecord[]>((resolve, reject) => {
        const request = db
          .transaction("commands")
          .objectStore("commands")
          .getAll();
        request.onsuccess = () => resolve(request.result as QueueRecord[]);
        request.onerror = () => reject(new Error("Không đọc được hàng đợi"));
      });
    } finally {
      db.close();
    }
  });
}

export async function insertRecord(page: Page, record: QueueRecord) {
  await page.evaluate(async (value) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("anmongi-offline", 1);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(new Error("Không mở được hàng đợi"));
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("commands", "readwrite");
        tx.objectStore("commands").put(value);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(new Error("Không ghi được hàng đợi"));
      });
    } finally {
      db.close();
    }
  }, record);
}
