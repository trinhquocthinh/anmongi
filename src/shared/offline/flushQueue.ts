import { captureResultSchema } from "@trinhquocthinh/contracts";
import { createHttpClient } from "../api/httpClient";
import { ApiError } from "../api/ApiError";
import { NetworkError } from "../api/NetworkError";
import { refreshIdentity, getPageIdentity } from "./identity";
import {
  deleteRecord,
  listRecords,
  markRejected,
  type QueueRecord,
} from "./indexedDbQueue";

let active: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let attempts = 0;
let notBefore = 0;
let invalidator: (() => void) | undefined;

export function schedulePendingFlush(): void {
  if (timer !== undefined) return;
  timer = setTimeout(() => {
    timer = undefined;
    void flushQueue();
  }, 1000);
}

function scheduleRetry(error: unknown): void {
  const limited = error instanceof ApiError && error.status === 429;
  const transient =
    error instanceof NetworkError ||
    (error instanceof ApiError && error.status >= 500);
  if (!limited && !transient) return;
  clearTimeout(timer);
  const delay = Math.min(300_000, 1000 * 2 ** attempts++);
  // Chỉ 429 mới chặn gửi sớm; mạng vừa về thì sự kiện online được gửi ngay.
  if (limited) notBefore = Date.now() + delay;
  timer = setTimeout(() => {
    timer = undefined;
    notBefore = 0;
    void flushQueue();
  }, delay);
}

async function sendRecord(record: QueueRecord): Promise<boolean> {
  try {
    const result = await createHttpClient()({
      path: "/api/v1/capture-commands",
      method: "POST",
      body: record.command,
      schema: captureResultSchema,
    });
    if (result.clientCommandId !== record.command.clientCommandId) return false;
    if (result.status === "ACCEPTED")
      await deleteRecord(result.clientCommandId);
    else {
      // Cookie có thể đã đổi giữa chừng: xác nhận lại, sai tài khoản thì giữ PENDING.
      if (result.error.code === "ERR_NOT_HOUSEHOLD_MEMBER")
        await refreshIdentity();
      await markRejected(record, result.error);
    }
    attempts = 0;
    return true;
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 400 &&
      error.code === "ERR_VALIDATION"
    ) {
      await markRejected(record, {
        code: error.code,
        message: error.message,
      });
      return true;
    }
    scheduleRetry(error);
    return false;
  }
}

async function drain(): Promise<void> {
  if (!navigator.onLine || Date.now() < notBefore) return;
  try {
    const identity = await refreshIdentity();
    if (!identity.householdId || identity.status !== "ACTIVE") return;
    let changed = false;
    for (const record of await listRecords(identity.accountId)) {
      if (record.state !== "PENDING") continue;
      if (
        !navigator.onLine ||
        getPageIdentity()?.accountId !== identity.accountId
      )
        break;
      if (!(await sendRecord(record))) break;
      changed = true;
    }
    if (changed) invalidator?.();
  } catch (error) {
    // Lỗi phiên/mạng: giữ nguyên mọi lệnh trên máy.
    scheduleRetry(error);
  }
}

export function flushQueue(invalidate?: () => void): Promise<void> {
  if (invalidate) invalidator = invalidate;
  if (!active)
    active = drain().finally(() => {
      active = null;
    });
  return active;
}

export function startOfflineSync(invalidate: () => void): () => void {
  invalidator = invalidate;
  const flush = () => {
    void flushQueue();
  };
  const visible = () => {
    if (document.visibilityState === "visible") flush();
  };
  window.addEventListener("online", flush);
  document.addEventListener("visibilitychange", visible);
  flush();
  return () => {
    window.removeEventListener("online", flush);
    document.removeEventListener("visibilitychange", visible);
    clearTimeout(timer);
    timer = undefined;
    invalidator = undefined;
    attempts = 0;
    notBefore = 0;
  };
}
