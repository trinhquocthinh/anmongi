import "fake-indexeddb/auto";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import type { ProcurementCaptureCommand } from "@trinhquocthinh/contracts";
import { listRecords, putRecord, clearAccountRecords } from "./indexedDbQueue";
import { flushQueue, startOfflineSync } from "./flushQueue";
import { clearPageIdentity } from "./identity";
import {
  accountId,
  itemId,
  me,
  record,
  response,
  signIn,
} from "../../../test/offlineQueueTestHelpers";

beforeEach(async () => {
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("location", { reload: vi.fn() });
  await clearAccountRecords(accountId);
});
afterEach(() => {
  clearPageIdentity(accountId);
  vi.stubGlobal("navigator", { onLine: false });
  startOfflineSync(() => undefined)();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("uses fresh account B rather than cached account A", async () => {
  const entry = record();
  await putRecord(entry);
  await signIn();
  const fetch = vi
    .fn()
    .mockResolvedValue(
      response({ ...me, accountId: "44444444-4444-4444-8444-444444444444" }),
    );
  vi.stubGlobal("fetch", fetch);
  await flushQueue();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(await listRecords(accountId)).toEqual([entry]);
});
it("marks REJECTED and never automatically retries it", async () => {
  const entry = record();
  await putRecord(entry);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response(me))
    .mockResolvedValueOnce(
      response({
        clientCommandId: entry.command.clientCommandId,
        status: "REJECTED",
        error: { code: "ERR_COMMAND_EXPIRED", message: "Quá hạn" },
      }),
    )
    .mockResolvedValueOnce(response(me));
  vi.stubGlobal("fetch", fetch);
  await flushQueue();
  await flushQueue();
  expect(fetch).toHaveBeenCalledTimes(3);
  expect((await listRecords(accountId))[0]).toMatchObject({
    state: "REJECTED",
    error: { code: "ERR_COMMAND_EXPIRED" },
  });
});
it.each([400, 503])(
  "handles HTTP %s without dropping unsent commands",
  async (status) => {
    const entry = record();
    await putRecord(entry);
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(response(me))
        .mockResolvedValueOnce(
          response(
            {
              error: {
                code: status === 400 ? "ERR_VALIDATION" : "ERR_UNAVAILABLE",
                message: "Lỗi",
              },
            },
            status,
          ),
        ),
    );
    await flushQueue();
    expect((await listRecords(accountId))[0]).toMatchObject({
      state: status === 400 ? "REJECTED" : "PENDING",
    });
  },
);
it("is single flight, sends oldest first and invalidates after acceptance", async () => {
  const older = record();
  const newer = record();
  newer.command.createdAt = new Date(
    Date.parse(older.command.createdAt) + 1000,
  ).toISOString();
  await putRecord(newer);
  await putRecord(older);
  const order: string[] = [];
  const invalidate = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (!init?.body) return response(me);
      const command = JSON.parse(
        init.body as string,
      ) as ProcurementCaptureCommand;
      order.push(command.clientCommandId);
      return response({
        clientCommandId: command.clientCommandId,
        status: "ACCEPTED",
        resultRef: { entityType: "SupplyNeed", entityId: itemId },
      });
    }),
  );
  await Promise.all([flushQueue(invalidate), flushQueue(invalidate)]);
  expect(order).toEqual([
    older.command.clientCommandId,
    newer.command.clientCommandId,
  ]);
  expect(await listRecords(accountId)).toEqual([]);
  expect(invalidate).toHaveBeenCalledOnce();
});
