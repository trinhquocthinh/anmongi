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
import { NotificationsSheet } from "./shell/NotificationsSheet";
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
  isOnline: boolean;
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
  const isFocusedOnboarding =
    !showNoHouseholdWelcome && pathname === "/onboarding";
  const hideSidebar = showNoHouseholdWelcome || isFocusedOnboarding;
  return {
    showNoHouseholdWelcome,
    isFocusedOnboarding,
    hideSidebar,
    headerTitle: showNoHouseholdWelcome
      ? "Chào bạn đến với anmongi"
      : meta.title,
    pageTitle: showNoHouseholdWelcome ? "Chào bạn" : meta.title,
    showTabBar: !hideSidebar && meta.showTabBar,
    showBackButton: !hideSidebar && meta.showBackButton,
    backLabel: meta.backLabel,
    backTo: meta.backTo,
    showNotificationButton: !hideSidebar,
    hasUnreadNotification: Boolean(status?.openDefrostReminder),
    headerBadge: isFocusedOnboarding ? "≤ 2 phút" : null,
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

function buildHeaderProps(
  view: ReturnType<typeof resolveShellDisplay>,
  isLargeText: boolean,
  onToggleLargeText: () => void,
  onOpenNotifications: () => void,
) {
  return {
    title: view.headerTitle,
    showBackButton: view.showBackButton,
    backLabel: view.backLabel,
    backTo: view.backTo,
    showNotificationButton: view.showNotificationButton,
    hasUnreadNotification: view.hasUnreadNotification,
    onOpenNotifications,
    headerBadge: view.headerBadge,
    focusedOnboarding: view.isFocusedOnboarding,
    isLargeText,
    onToggleLargeText,
  };
}

export function AppShell() {
  const { pathname, search } = useLocation();
  const isOnline = useOnlineStatus();
  const isUnauthenticated = useAuthBannerState();
  const { isLargeText, toggleLargeText } = useLargeText();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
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
    isOnline,
    isLargeText,
    toggleLargeText,
  };
  const contentClass = view.hideSidebar
    ? `${styles.contentColumn} ${styles.contentColumnFocused}`
    : styles.contentColumn;

  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skipLink}>
        Bỏ qua đến nội dung
      </a>
      {!view.hideSidebar ? <Sidebar isOnline={isOnline} /> : null}
      <div className={contentClass}>
        <ShellHeader
          {...buildHeaderProps(view, isLargeText, toggleLargeText, () =>
            setNotificationsOpen(true),
          )}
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
      <NotificationsSheet
        open={notificationsOpen}
        status={kitchen.status}
        onClose={() => setNotificationsOpen(false)}
      />
    </div>
  );
}
