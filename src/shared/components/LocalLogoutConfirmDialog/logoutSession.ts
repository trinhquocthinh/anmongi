import { createHttpClient } from "../../api/httpClient";
import { ApiError } from "../../api/ApiError";
import { refreshIdentity, clearPageIdentity } from "../../offline/identity";
import { clearAccountRecords, listRecords } from "../../offline/indexedDbQueue";
import { flushQueue } from "../../offline/flushQueue";
import { getErrorMessage } from "../../utils/errors/getErrorMessage";

export async function logoutSession(
  sync: boolean,
  accountId: string | undefined,
  displayedCount: number,
  onRedirect: (url: string) => void,
): Promise<string | null> {
  if (!navigator.onLine)
    return "Đang mất mạng. Bạn nên bấm Hủy để giữ các thao tác trên máy.";
  try {
    const current = await refreshIdentity();
    if (accountId && accountId !== current.accountId)
      return "Tài khoản đã thay đổi. Bạn xem lại thao tác trước khi đăng xuất.";
    const before = await listRecords(current.accountId);
    if (!sync && before.length !== displayedCount)
      return `Máy này còn ${before.length} thao tác chưa đồng bộ. Bạn xem lại trước khi đăng xuất.`;
    if (sync) {
      await flushQueue();
      const remaining = await listRecords(current.accountId);
      if (remaining.length > 0)
        return `Còn ${remaining.length} thao tác chưa đồng bộ. Bạn xem Cần xác nhận lại trước khi đăng xuất.`;
    }
    if (sync && (await refreshIdentity()).accountId !== current.accountId)
      return "Tài khoản đã thay đổi. Bạn xem lại thao tác trước khi đăng xuất.";
    await createHttpClient()({
      path: "/api/v1/sessions/current",
      method: "DELETE",
      schema: null,
    });
    await clearAccountRecords(current.accountId);
    clearPageIdentity(current.accountId);
    onRedirect("/");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) onRedirect("/");
    else return getErrorMessage(error);
  }
  return null;
}
