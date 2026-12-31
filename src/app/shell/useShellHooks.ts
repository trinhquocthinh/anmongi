import { useKitchenStatus } from "../useKitchenStatus";
import { useLargeText } from "../useLargeText";
import { useReloadToWelcome } from "./useReloadToWelcome";
import { useAuthBannerState, useOnlineStatus } from "./useShellNetwork";

export function useShellHooks() {
  const isOnline = useOnlineStatus();
  const isUnauthenticated = useAuthBannerState();
  const { isLargeText, toggleLargeText } = useLargeText();
  const kitchen = useKitchenStatus();
  // Máy chủ đã nhận phiên (200, hoặc 403 vì chưa có nhà) mà 401 đến sau thì chỉ
  // hiện dải, tránh làm mất dữ liệu đang nhập.
  useReloadToWelcome({
    error: kitchen.error,
    hasSession: kitchen.status !== undefined || kitchen.isNotHouseholdMember,
  });
  return { isOnline, isUnauthenticated, isLargeText, toggleLargeText, kitchen };
}
