import { useEffect, useState } from "react";
import { subscribeHttpClientEvents } from "../apiClient";

export { useOnlineStatus } from "../../shared/hooks/useOnlineStatus";

export function useAuthBannerState(): boolean {
  const [isUnauthenticated, setIsUnauthenticated] = useState(false);

  useEffect(() => {
    return subscribeHttpClientEvents({
      onUnauthenticated: () => setIsUnauthenticated(true),
      onSuccess: () => setIsUnauthenticated(false),
    });
  }, []);

  return isUnauthenticated;
}
