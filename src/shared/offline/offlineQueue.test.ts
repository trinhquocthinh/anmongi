import "fake-indexeddb/auto";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import type { ProcurementCaptureCommand } from "@trinhquocthinh/contracts";
import { listRecords, putRecord, clearAccountRecords } from "./indexedDbQueue";
import { flushQueue, startOfflineSync } from "./flushQueue";

import {
  accountId,
  me,
  operations,
  record,
  response,
} from "../../../test/offlineQueueTestHelpers";

beforeEach(async () => {
  localStorage.clear();
  vi.stubGlobal("navigator", { onLine: true });
  await clearAccountRecords(accountId);
  await clearAccountRecords("44444444-4444-4444-8444-444444444444");
});
afterEach(() => {
  vi.stubGlobal("navigator", { onLine: false });
  startOfflineSync(() => undefined)();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("offline command persistence", () => {
  it.each(operations)(
    "persists $type and isolates the account partition",
    async (operation) => {
      const entry = record(operation);
      await putRecord(entry);
      expect(await listRecords(accountId)).toContainEqual(entry);
      expect(await listRecords("another-account")).toEqual([]);
    },
  );
  it("keeps dormant commands on 401 without sending them", async () => {
    const entry = record(undefined, "44444444-4444-4444-8444-444444444444");
    await putRecord(entry);
    const fetch = vi
      .fn()
      .mockResolvedValue(
        response(
          { error: { code: "ERR_UNAUTHENTICATED", message: "Hết phiên" } },
          401,
        ),
      );
    vi.stubGlobal("fetch", fetch);
    await flushQueue();
    expect(
      await listRecords("44444444-4444-4444-8444-444444444444"),
    ).toContainEqual(entry);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("TC-128 keeps the same UUID on 429 and sends only the fresh account", async () => {
    const entry = record();
    await putRecord(entry);
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(me))
      .mockResolvedValueOnce(
        response({ error: { code: "ERR_RATE_LIMITED", message: "Chờ" } }, 429),
      );
    vi.stubGlobal("fetch", fetch);
    await flushQueue();
    expect(fetch).toHaveBeenCalledTimes(2);
    const sent = JSON.parse(
      fetch.mock.calls[1]![1].body as string,
    ) as ProcurementCaptureCommand;
    expect(sent.clientCommandId).toBe(
      (await listRecords(accountId))[0]?.command.clientCommandId,
    );
  });
});
