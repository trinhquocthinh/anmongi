import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "../api/ApiError";
import { NetworkError } from "../api/NetworkError";
import { captureWrite } from "./captureAction";
import {
  clearAccountRecords,
  listRecords,
  retryRecord,
  putRecord,
  deleteRecord,
} from "./indexedDbQueue";
import {
  clearPageIdentity,
  getPageIdentity,
  refreshIdentity,
} from "./identity";
import { startOfflineSync } from "./flushQueue";
import {
  accountId,
  me,
  record,
  response,
  signIn,
} from "../../../test/offlineQueueTestHelpers";

beforeEach(async () => {
  vi.stubGlobal("navigator", { onLine: false });
  await signIn();
  await clearAccountRecords(accountId);
});
afterEach(() => {
  vi.stubGlobal("navigator", { onLine: false });
  startOfflineSync(() => undefined)();
  clearPageIdentity(accountId);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
function input() {
  const entry = record();
  return {
    type: entry.command.type,
    payload: entry.command.payload,
    clientCommandId: entry.command.clientCommandId,
    label: entry.label,
  };
}
function apiError(
  status: number,
  code: "ERR_UNAVAILABLE" | "ERR_VALIDATION" = "ERR_UNAVAILABLE",
) {
  return new ApiError({ status, code, message: "Lỗi", requestId: null });
}

it("enqueues offline without direct request; createdAt comes from UUID, not enqueue time", async () => {
  const command = input();
  const send = vi.fn();
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 600_000);
  expect(await captureWrite(command, send)).toEqual({ savedLocally: true });
  expect(send).not.toHaveBeenCalled();
  const [saved] = await listRecords(accountId);
  expect(saved?.command.createdAt).toBe(
    new Date(
      parseInt(command.clientCommandId.replaceAll("-", "").slice(0, 12), 16),
    ).toISOString(),
  );
});
it.each([new NetworkError(), apiError(503), apiError(429)])(
  "keeps the same UUID after transient direct failure %s",
  async (error) => {
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Network down")),
    );
    const command = input();
    await captureWrite(command, () => Promise.reject(error));
    expect((await listRecords(accountId))[0]?.command.clientCommandId).toBe(
      command.clientCommandId,
    );
  },
);
it("returns a successful direct response without loading identity", async () => {
  vi.stubGlobal("navigator", { onLine: true });
  const send = vi.fn().mockResolvedValue({ id: "saved" });
  expect(await captureWrite(input(), send)).toEqual({ id: "saved" });
});
it("keeps validation errors on the direct path", async () => {
  vi.stubGlobal("navigator", { onLine: true });
  const error = apiError(400, "ERR_VALIDATION");
  await expect(captureWrite(input(), () => Promise.reject(error))).rejects.toBe(
    error,
  );
  expect(await listRecords(accountId)).toEqual([]);
});
it("preserves direct error when no identity is available", async () => {
  clearPageIdentity(accountId);
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValue(new TypeError("Network down")),
  );
  const error = new NetworkError();
  await expect(captureWrite(input(), () => Promise.reject(error))).rejects.toBe(
    error,
  );
});
it("rejects offline edits while household is pending deletion", async () => {
  clearPageIdentity(accountId);
  await signIn({
    ...me,
    household: { ...me.household, status: "DELETION_PENDING" },
  });
  await expect(captureWrite(input(), vi.fn())).rejects.toThrow("chờ xóa");
});
it("refreshes identity, preserves it on 401 and clears only the matching account", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(response(me))
      .mockResolvedValueOnce(
        response(
          { error: { code: "ERR_UNAUTHENTICATED", message: "Hết phiên" } },
          401,
        ),
      ),
  );
  await refreshIdentity();
  clearPageIdentity("another-account");
  expect(getPageIdentity()?.accountId).toBe(accountId);
  await expect(refreshIdentity()).rejects.toMatchObject({ status: 401 });
  expect(getPageIdentity()?.accountId).toBe(accountId);
  clearPageIdentity(accountId);
  expect(getPageIdentity()).toBeNull();
});
it("explicit retry replaces the rejected command with a new UUID and removes its error", async () => {
  const original = {
    ...record(),
    state: "REJECTED" as const,
    error: { code: "ERR_COMMAND_EXPIRED", message: "Quá hạn" },
  };
  await putRecord(original);
  await retryRecord(original);
  const [next] = await listRecords(accountId);
  expect(next?.command.clientCommandId).not.toBe(
    original.command.clientCommandId,
  );
  expect(next?.state).toBe("PENDING");
  expect(next?.error).toBeUndefined();
  await deleteRecord(next!.command.clientCommandId);
  expect(await listRecords(accountId)).toEqual([]);
});
