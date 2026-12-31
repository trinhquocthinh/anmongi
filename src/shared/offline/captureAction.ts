import type { ProcurementCaptureCommand } from "@trinhquocthinh/contracts";
import { ApiError } from "../api/ApiError";
import { NetworkError } from "../api/NetworkError";
import { NotSavedLocallyError } from "../utils/errors/NotSavedLocallyError";
import type { SavedLocally } from "../utils/offline/SavedLocally";

type CaptureInput = Pick<
  ProcurementCaptureCommand,
  "type" | "payload" | "clientCommandId"
> & { label: string };

function canEnqueue(error: unknown): boolean {
  return (
    error instanceof NetworkError ||
    (error instanceof ApiError &&
      (error.status === 429 ||
        (error.status === 503 && error.code === "ERR_UNAVAILABLE")))
  );
}

async function enqueue(input: CaptureInput): Promise<void> {
  const [{ getPageIdentity, refreshIdentity, isSessionEnded }, { putRecord }] =
    await Promise.all([import("./identity"), import("./indexedDbQueue")]);
  let identity = getPageIdentity();
  if (navigator.onLine) {
    try {
      identity = await refreshIdentity();
    } catch (error) {
      if (!canEnqueue(error)) throw error;
    }
  }
  if (isSessionEnded())
    throw new NotSavedLocallyError(
      "Phiên đã kết thúc ở tab khác. Hãy đăng nhập lại.",
    );
  if (!identity?.householdId)
    throw new NotSavedLocallyError(
      "Cần kết nối mạng một lần để xác nhận Bếp nhà trước khi lưu trên máy.",
    );
  if (identity.status !== "ACTIVE")
    throw new NotSavedLocallyError(
      "Hộ gia đình đang trong thời gian chờ xóa nên tạm khóa ghi dữ liệu mới.",
    );
  const { label, ...command } = input;
  await putRecord({
    accountId: identity.accountId,
    label,
    state: "PENDING",
    command: {
      ...command,
      actorAccountId: identity.accountId,
      householdId: identity.householdId,
      domainAppKey: "procurement",
      createdAt: new Date(
        parseInt(input.clientCommandId.replaceAll("-", "").slice(0, 12), 16),
      ).toISOString(),
    } as ProcurementCaptureCommand,
  });
  if (navigator.onLine) {
    const { schedulePendingFlush } = await import("./flushQueue");
    schedulePendingFlush();
  }
}

async function captureAction<T>(
  input: CaptureInput,
  send: () => Promise<T>,
): Promise<{ queued: boolean; result?: T }> {
  let directError: unknown;
  if (navigator.onLine) {
    try {
      return { queued: false, result: await send() };
    } catch (error) {
      if (!canEnqueue(error)) throw error;
      directError = error;
    }
  }
  try {
    await enqueue(input);
  } catch (error) {
    // Giữ nguyên loại lỗi gốc (màn hình dựa vào đó để thử lại cùng mã lệnh).
    if (directError instanceof NetworkError) directError.notSaved = true;
    throw directError ?? error;
  }
  return { queued: true };
}

export async function captureWrite<T>(
  input: CaptureInput,
  send: () => Promise<T>,
): Promise<T | SavedLocally> {
  const outcome = await captureAction(input, send);
  return outcome.queued ? { savedLocally: true } : outcome.result!;
}
