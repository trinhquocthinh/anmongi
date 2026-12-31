import { meResponseSchema } from "@trinhquocthinh/contracts";
import { createHttpClient } from "../api/httpClient";
import { notifyQueue } from "./queueEvents";

export interface OfflineIdentity {
  accountId: string;
  householdId: string | null;
  status: "ACTIVE" | "DELETION_PENDING" | null;
}

/**
 * Tài khoản của lần tải trang này, chỉ giữ trong bộ nhớ: máy dùng chung không được
 * suy ra tài khoản từ lần đăng nhập trước hoặc từ tab khác.
 */
let pageIdentity: OfflineIdentity | null = null;
let refreshing: Promise<OfflineIdentity> | null = null;

/** Tab khác đã đăng xuất: chặn xếp hàng cho tới khi `/me` xác nhận lại. */
let sessionEnded = false;
const channel =
  typeof BroadcastChannel === "undefined"
    ? null
    : new BroadcastChannel("anmongi-session");
channel?.addEventListener("message", (event: MessageEvent) => {
  const { ended } = event.data as { ended?: string };
  if (ended && pageIdentity?.accountId === ended) sessionEnded = true;
});

export function isSessionEnded(): boolean {
  return sessionEnded;
}

export function getPageIdentity(): OfflineIdentity | null {
  return pageIdentity;
}

async function fetchIdentity(): Promise<OfflineIdentity> {
  const me = await createHttpClient()({
    path: "/api/v1/me",
    schema: meResponseSchema,
  });
  if (pageIdentity && pageIdentity.accountId !== me.accountId) {
    window.location.reload();
    throw new Error("Tài khoản đã thay đổi. Đang tải lại trang.");
  }
  sessionEnded = false;
  pageIdentity = {
    accountId: me.accountId,
    householdId: me.household?.householdId ?? null,
    status: me.household?.status ?? null,
  };
  notifyQueue();
  return pageIdentity;
}

export function refreshIdentity(): Promise<OfflineIdentity> {
  refreshing ??= fetchIdentity().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export function clearPageIdentity(accountId: string): void {
  channel?.postMessage({ ended: accountId });
  if (pageIdentity?.accountId !== accountId) return;
  pageIdentity = null;
  sessionEnded = false;
  notifyQueue();
}
