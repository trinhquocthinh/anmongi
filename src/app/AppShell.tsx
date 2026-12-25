import type { KitchenStatusDto } from "@trinhquocthinh/contracts";
import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { ApiError } from "../shared/api/ApiError";
import { getErrorMessage } from "../shared/utils/errors/getErrorMessage";
import { subscribeHttpClientEvents } from "./apiClient";
import styles from "./AppShell.module.css";
import { resolveRouteMeta } from "./routeMeta";
import { ShellHeader } from "./shell/ShellHeader";
import { Sidebar } from "./shell/Sidebar";
import { StatusBanners } from "./shell/StatusBanners";
import { TabBar } from "./shell/TabBar";
import { useKitchenStatus } from "./useKitchenStatus";
import { useLargeText } from "./useLargeText";

interface AppShellOutletContext {
  effectiveGateLevel: number;
  status: KitchenStatusDto | undefined;
}

function useOnlineStatus(): boolean {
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

function useAuthBannerState(): boolean {
  const [isUnauthenticated, setIsUnauthenticated] = useState(false);

  useEffect(() => {
    return subscribeHttpClientEvents({
      onUnauthenticated: () => setIsUnauthenticated(true),
      onSuccess: () => setIsUnauthenticated(false),
    });
  }, []);

  return isUnauthenticated;
}

function useOnboardingRedirect(
  status: KitchenStatusDto | undefined,
  pathname: string,
  search: string,
): void {
  const navigate = useNavigate();

  useEffect(() => {
    if (!status || status.hasKitchenProfile) {
      return;
    }
    if (
      pathname.startsWith("/onboarding") ||
      pathname.startsWith("/settings")
    ) {
      return;
    }
    const params = new URLSearchParams(search);
    if (params.has("prefillText")) {
      void navigate("/onboarding", {
        replace: true,
        state: { from: `${pathname}${search}` },
      });
    } else {
      void navigate("/onboarding", { replace: true });
    }
  }, [navigate, pathname, search, status]);
}

function getServiceUnavailableMessage(error: unknown): string | null {
  if (
    error instanceof ApiError &&
    (error.status === 503 || error.code === "ERR_UNAVAILABLE")
  ) {
    return getErrorMessage(error);
  }
  return null;
}

export function AppShell() {
  const location = useLocation();
  const meta = resolveRouteMeta(location.pathname);
  const isOnline = useOnlineStatus();
  const isUnauthenticated = useAuthBannerState();
  const { isLargeText, toggleLargeText } = useLargeText();
  const {
    status,
    effectiveGateLevel,
    gateDowngradeMessage,
    error,
    retryStatus,
  } = useKitchenStatus();

  useEffect(() => {
    document.title = `${meta.title} · anmongi`;
  }, [meta.title]);

  useOnboardingRedirect(status, location.pathname, location.search);

  const serviceUnavailableMessage = getServiceUnavailableMessage(error);
  const outletContext: AppShellOutletContext = { effectiveGateLevel, status };

  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skipLink}>
        Bỏ qua đến nội dung
      </a>

      <Sidebar
        isOnline={isOnline}
        isLargeText={isLargeText}
        onToggleLargeText={toggleLargeText}
      />

      <div className={styles.contentColumn}>
        <ShellHeader title={meta.title} showBackButton={meta.showBackButton} />

        <main
          id="main-content"
          tabIndex={-1}
          className={
            meta.showTabBar
              ? styles.main
              : `${styles.main} ${styles.mainNoTabBar}`
          }
        >
          <StatusBanners
            isOnline={isOnline}
            isUnauthenticated={isUnauthenticated}
            serviceUnavailableMessage={serviceUnavailableMessage}
            gateDowngradeMessage={gateDowngradeMessage}
            pathname={location.pathname}
            onRetryStatus={retryStatus}
          />
          <Outlet context={outletContext} />
        </main>
      </div>

      {meta.showTabBar ? <TabBar /> : null}
    </div>
  );
}
