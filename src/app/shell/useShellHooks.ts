import { useKitchenStatus } from "../useKitchenStatus";
import { useLargeText } from "../useLargeText";
import { useAuthBannerState, useOnlineStatus } from "./useShellNetwork";

export function useShellHooks() {
  const isOnline = useOnlineStatus();
  const isUnauthenticated = useAuthBannerState();
  const { isLargeText, toggleLargeText } = useLargeText();
  const kitchen = useKitchenStatus();
  return { isOnline, isUnauthenticated, isLargeText, toggleLargeText, kitchen };
}
