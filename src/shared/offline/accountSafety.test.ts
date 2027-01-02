import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  clearPageIdentity,
  getPageIdentity,
  refreshIdentity,
} from "./identity";
import { flushQueue, startOfflineSync } from "./flushQueue";
import { captureWrite } from "./captureAction";
import { NetworkError } from "../api/NetworkError";
import { getErrorMessage } from "../utils/errors/getErrorMessage";
import {
  clearAccountRecords,
  listRecords,
  markRejected,
  putRecord,
  retryRecord,
} from "./indexedDbQueue";
import {
  accountId,
  me,
  record,
  response,
  signIn,
} from "../../../test/offlineQueueTestHelpers";

const other = { ...me, accountId: "44444444-4444-4444-8444-444444444444" };
const reload = vi.fn();

beforeEach(async () => {
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("location", { reload });
  await clearAccountRecords(accountId);
});
afterEach(() => {
  clearPageIdentity(accountId);
  vi.stubGlobal("navigator", { onLine: false });
  startOfflineSync(() => undefined)();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  reload.mockReset();
});

it("không nhớ tài khoản qua lần tải trang (không lưu xuống máy)", async () => {
  await signIn();
  expect(JSON.stringify(localStorage)).not.toContain(accountId);
});

it("tải lại trang và không đổi tài khoản khi cookie đã là người khác", async () => {
  await signIn();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(other)));
  await expect(refreshIdentity()).rejects.toThrow("Tài khoản đã thay đổi");
  expect(reload).toHaveBeenCalledOnce();
  expect(getPageIdentity()?.accountId).toBe(accountId);
});

it("giữ PENDING khi bị từ chối vì tài khoản đổi giữa lúc đang gửi", async () => {
  const entry = record();
  await putRecord(entry);
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(response(me))
      .mockResolvedValueOnce(
        response({
          clientCommandId: entry.command.clientCommandId,
          status: "REJECTED",
          error: { code: "ERR_NOT_HOUSEHOLD_MEMBER", message: "Sai nhà" },
        }),
      )
      .mockResolvedValueOnce(response(other)),
  );
  await flushQueue();
  expect(await listRecords(accountId)).toEqual([entry]);
});

it("không hồi sinh lệnh đã bị xoá khi phản hồi về muộn", async () => {
  const entry = record();
  await markRejected(entry, { code: "ERR_CONFLICT", message: "Muộn" });
  expect(await listRecords(accountId)).toEqual([]);
});

it("xác nhận lại hai lần (hai tab) chỉ tạo một lệnh mới", async () => {
  const entry = { ...record(), state: "REJECTED" as const };
  await putRecord(entry);
  await retryRecord(entry);
  await retryRecord(entry);
  expect(await listRecords(accountId)).toHaveLength(1);
});

it("không gửi lại trước hạn backoff khi có sự kiện online", async () => {
  await putRecord(record());
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response(me))
    .mockResolvedValueOnce(
      response({ error: { code: "ERR_RATE_LIMITED", message: "Chậm" } }, 429),
    );
  vi.stubGlobal("fetch", fetch);
  await flushQueue();
  await flushQueue();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("báo rõ là CHƯA lưu khi trang chưa xác nhận được tài khoản", async () => {
  const input = record().command;
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
  const error: unknown = await captureWrite(
    { ...input, label: "Rau" },
    async () => {
      throw new NetworkError();
    },
  ).catch((caught: unknown) => caught);
  expect(getErrorMessage(error)).toContain("chưa được lưu trên máy");
});

it("không xếp hàng nữa sau khi tab khác đã đăng xuất", async () => {
  await signIn();
  const otherTab = new BroadcastChannel("anmongi-session");
  otherTab.postMessage({ ended: accountId });
  await new Promise((resolve) => setTimeout(resolve, 50));
  otherTab.close();
  vi.stubGlobal("navigator", { onLine: false });
  const input = record().command;
  await expect(
    captureWrite({ ...input, label: "Rau" }, async () => null),
  ).rejects.toThrow("Phiên đã kết thúc");
  expect(await listRecords(accountId)).toEqual([]);
});

it("429 ở /me cũng hẹn gửi lại", async () => {
  await putRecord(record());
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const fetch = vi.fn(async () =>
    response({ error: { code: "ERR_RATE_LIMITED", message: "Chậm" } }, 429),
  );
  vi.stubGlobal("fetch", fetch);
  await flushQueue();
  await vi.advanceTimersByTimeAsync(1100);
  expect(fetch).toHaveBeenCalledTimes(2);
  vi.useRealTimers();
});

it.each([
  ["lỗi mạng", () => Promise.reject(new TypeError("Failed to fetch"))],
  ["lỗi 503", () => Promise.resolve(response({}, 503))],
])("%s ở /me ngay khi có mạng lại thì tự gửi lại", async (_name, fail) => {
  await putRecord(record());
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const fetch = vi.fn(fail);
  vi.stubGlobal("fetch", fetch);
  await flushQueue();
  await vi.advanceTimersByTimeAsync(1100);
  expect(fetch).toHaveBeenCalledTimes(2);
  vi.useRealTimers();
});

it("lỗi mạng khi gửi lệnh thì tự gửi lại, sự kiện online không phải chờ", async () => {
  await putRecord(record());
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).endsWith("/me")) return response(me);
    throw new TypeError("Failed to fetch");
  });
  vi.stubGlobal("fetch", fetch);
  await flushQueue();
  await flushQueue();
  expect(fetch).toHaveBeenCalledTimes(4);
  await vi.advanceTimersByTimeAsync(2100);
  vi.useRealTimers();
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(6));
  expect(await listRecords(accountId)).toHaveLength(1);
});
