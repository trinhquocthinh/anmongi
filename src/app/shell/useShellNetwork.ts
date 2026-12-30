import { useEffect, useState } from "react";
import { subscribeHttpClientEvents } from "../apiClient";

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return isOnline;
}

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
