import type { KitchenStatusDto } from "@trinhquocthinh/contracts";
import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
// Đứng trước AppShell.module.css để CSS khung app nạp sau CSS của các sheet.
import { QuickStoreSheets, QuickStoreToast } from "./shell/QuickStore";
import { ApiError } from "../shared/api/ApiError";
import { DeletionPendingBanner } from "../shared/components/DeletionPendingBanner";
import { getErrorMessage } from "../shared/utils/errors/getErrorMessage";
import { clearPrefillFromHistory } from "../shared/utils/prefill/prefillHistory";
import {
  peekPendingPrefill,
  setPendingPrefill,
} from "../shared/utils/prefill/prefillHolder";
import { getAccountsUrls } from "./accountsUrls";
import styles from "./AppShell.module.css";
import { NoHouseholdWelcomePage } from "./pages/NoHouseholdWelcomePage";
import { resolveRouteMeta } from "./routeMeta";
import { useQuickStore, useQuickStoreToast } from "./shell/useQuickStore";
import { useDocumentTitle } from "./shell/useDocumentTitle";
import { NotificationsSheet } from "./shell/NotificationsSheet";
import { ShellHeader } from "./shell/ShellHeader";
import { Sidebar } from "./shell/Sidebar";
import { StatusBanners } from "./shell/StatusBanners";
import { TabBar } from "./shell/TabBar";
import { useShellHooks } from "./shell/useShellHooks";
import type { UseKitchenStatusResult } from "./useKitchenStatus";

export interface AppShellOutletContext {
  effectiveGateLevel: number;
  status: KitchenStatusDto | undefined;
  isOnline: boolean;
  isLargeText: boolean;
  toggleLargeText: () => void;
}

function useOnboardingRedirect(
  status: KitchenStatusDto | undefined,
  pathname: string,
  search: string,
): void {
  const navigate = useNavigate();

  useEffect(() => {
    if (
      !status ||
      status.hasKitchenProfile ||
      pathname.startsWith("/onboarding") ||
      pathname.startsWith("/settings")
    ) {
      return;
    }
    const prefill = new URLSearchParams(search).get("prefillText");
    const hasPrefill = prefill !== null || peekPendingPrefill() !== null;
    if (prefill !== null) {
      setPendingPrefill(prefill);
      clearPrefillFromHistory();
    }
    void navigate("/onboarding", {
      replace: true,
      ...(hasPrefill && { state: { from: pathname } }),
    });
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
    isTodayHeader: !showNoHouseholdWelcome && pathname === "/today",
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
    isTodayHeader: view.isTodayHeader,
    isLargeText,
    onToggleLargeText,
  };
}

function useShellState() {
  const { pathname, search } = useLocation();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const quickStore = useQuickStore();
  const s = useShellHooks();
  const view = resolveShellDisplay(
    resolveRouteMeta(pathname),
    pathname,
    s.kitchen,
  );
  useDocumentTitle(view.pageTitle);
  useOnboardingRedirect(s.kitchen.status, pathname, search);
  useQuickStoreToast(quickStore);

  const outletContext: AppShellOutletContext = {
    effectiveGateLevel: s.kitchen.effectiveGateLevel,
    status: s.kitchen.status,
    isOnline: s.isOnline,
    isLargeText: s.isLargeText,
    toggleLargeText: s.toggleLargeText,
  };
  const colClass = view.hideSidebar
    ? `${styles.contentColumn} ${styles.contentColumnFocused}`
    : styles.contentColumn;

  return {
    s,
    view,
    notificationsOpen,
    setNotificationsOpen,
    quickStore,
    outletContext,
    colClass,
    pathname,
  };
}

export function AppShell() {
  const {
    s,
    view,
    notificationsOpen,
    setNotificationsOpen,
    quickStore,
    outletContext,
    colClass,
    pathname,
  } = useShellState();

  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skipLink}>
        Bỏ qua đến nội dung
      </a>
      {!view.hideSidebar ? <Sidebar isOnline={s.isOnline} /> : null}
      <div className={colClass}>
        <ShellHeader
          {...buildHeaderProps(view, s.isLargeText, s.toggleLargeText, () =>
            setNotificationsOpen(true),
          )}
        />
        <ShellMain
          view={view}
          householdUrl={getAccountsUrls().household}
          isOnline={s.isOnline}
          isUnauthenticated={s.isUnauthenticated}
          gateDowngradeMessage={s.kitchen.gateDowngradeMessage}
          pathname={pathname}
          onRetryStatus={s.kitchen.retryStatus}
          outletContext={outletContext}
        />
      </div>
      <QuickStoreToast message={quickStore.toast} />
      {view.showTabBar ? (
        <TabBar
          isReadOnly={view.showDeletionPending}
          onQuickAdd={quickStore.openVoice}
        />
      ) : null}
      <NotificationsSheet
        open={notificationsOpen}
        status={s.kitchen.status}
        onClose={() => setNotificationsOpen(false)}
      />
      <QuickStoreSheets state={quickStore} />
    </div>
  );
}
