import type { KitchenStatusDto } from "@trinhquocthinh/contracts";
import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { ApiError } from "../shared/api/ApiError";
import { DeletionPendingBanner } from "../shared/components/DeletionPendingBanner";
import { getErrorMessage } from "../shared/utils/errors/getErrorMessage";
import { getAccountsUrls } from "./accountsUrls";
import { subscribeHttpClientEvents } from "./apiClient";
import styles from "./AppShell.module.css";
import { NoHouseholdWelcomePage } from "./pages/NoHouseholdWelcomePage";
import { resolveRouteMeta } from "./routeMeta";
import { ShellHeader } from "./shell/ShellHeader";
import { Sidebar } from "./shell/Sidebar";
import { StatusBanners } from "./shell/StatusBanners";
import { TabBar } from "./shell/TabBar";
import {
  useKitchenStatus,
  type UseKitchenStatusResult,
} from "./useKitchenStatus";
import { useLargeText } from "./useLargeText";

export interface AppShellOutletContext {
  effectiveGateLevel: number;
  status: KitchenStatusDto | undefined;
  isLargeText: boolean;
  toggleLargeText: () => void;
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

function resolveShellDisplay(
  meta: ReturnType<typeof resolveRouteMeta>,
  pathname: string,
  { status, error, isNotHouseholdMember }: UseKitchenStatusResult,
) {
  const showNoHouseholdWelcome =
    isNotHouseholdMember && pathname !== "/settings";
  return {
    showNoHouseholdWelcome,
    headerTitle: showNoHouseholdWelcome
      ? "Chào bạn đến với anmongi"
      : meta.title,
    pageTitle: showNoHouseholdWelcome ? "Chào bạn" : meta.title,
    showTabBar: !showNoHouseholdWelcome && meta.showTabBar,
    showBackButton: !showNoHouseholdWelcome && meta.showBackButton,
    showDeletionPending: status?.householdStatus === "DELETION_PENDING",
    serviceUnavailableMessage: getServiceUnavailableMessage(error),
  };
}

function useDocumentTitle(pageTitle: string): void {
  useEffect(() => {
    document.title = `${pageTitle} · anmongi`;
  }, [pageTitle]);
}

function ShellMain({
  view,
  householdUrl,
  isOnline,
  isUnauthenticated,
  gateDowngradeMessage,
  pathname,
  onRetryStatus,
  outletContext,
}: {
  view: ReturnType<typeof resolveShellDisplay>;
  householdUrl: string;
  isOnline: boolean;
  isUnauthenticated: boolean;
  gateDowngradeMessage: string | null;
  pathname: string;
  onRetryStatus: () => void;
  outletContext: AppShellOutletContext;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={
        view.showTabBar ? styles.main : `${styles.main} ${styles.mainNoTabBar}`
      }
    >
      {view.showDeletionPending ? (
        <DeletionPendingBanner householdUrl={householdUrl} />
      ) : null}
      <StatusBanners
        isOnline={isOnline}
        isUnauthenticated={isUnauthenticated}
        serviceUnavailableMessage={view.serviceUnavailableMessage}
        gateDowngradeMessage={gateDowngradeMessage}
        pathname={pathname}
        onRetryStatus={onRetryStatus}
      />
      {view.showNoHouseholdWelcome ? (
        <NoHouseholdWelcomePage householdUrl={householdUrl} />
      ) : (
        <Outlet context={outletContext} />
      )}
    </main>
  );
}

export function AppShell() {
  const { pathname, search } = useLocation();
  const isOnline = useOnlineStatus();
  const isUnauthenticated = useAuthBannerState();
  const { isLargeText, toggleLargeText } = useLargeText();
  const kitchen = useKitchenStatus();
  const view = resolveShellDisplay(
    resolveRouteMeta(pathname),
    pathname,
    kitchen,
  );
  const { household } = getAccountsUrls();

  useDocumentTitle(view.pageTitle);
  useOnboardingRedirect(kitchen.status, pathname, search);

  const outletContext: AppShellOutletContext = {
    effectiveGateLevel: kitchen.effectiveGateLevel,
    status: kitchen.status,
    isLargeText,
    toggleLargeText,
  };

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
        <ShellHeader
          title={view.headerTitle}
          showBackButton={view.showBackButton}
        />
        <ShellMain
          view={view}
          householdUrl={household}
          isOnline={isOnline}
          isUnauthenticated={isUnauthenticated}
          gateDowngradeMessage={kitchen.gateDowngradeMessage}
          pathname={pathname}
          onRetryStatus={kitchen.retryStatus}
          outletContext={outletContext}
        />
      </div>
      {view.showTabBar ? <TabBar /> : null}
    </div>
  );
}
