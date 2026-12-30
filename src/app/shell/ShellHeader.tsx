import { useLocation, useNavigate } from "react-router";
import styles from "../AppShell.module.css";
import { LogoutButton } from "./LogoutButton";
import { ShellIcon } from "./ShellIcons";
import { TodayHeader } from "./TodayHeader";

export interface ShellHeaderProps {
  title: string;
  showBackButton: boolean;
  backLabel?: string | undefined;
  backTo?: string | undefined;
  showNotificationButton?: boolean;
  hasUnreadNotification?: boolean;
  onOpenNotifications?: (() => void) | undefined;
  headerBadge?: string | null;
  focusedOnboarding?: boolean;
  isTodayHeader?: boolean;
  isLargeText?: boolean;
  onToggleLargeText?: (() => void) | undefined;
}

function NotificationActionButton({
  hasUnreadNotification,
  onClick,
}: {
  hasUnreadNotification: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.notificationButton}
      aria-label={
        hasUnreadNotification ? "Thông báo (có nhắc mới)" : "Thông báo"
      }
      onClick={onClick}
    >
      <ShellIcon name="bell" />
      {hasUnreadNotification ? (
        <span className={styles.notificationBadgeDot} aria-hidden="true" />
      ) : null}
    </button>
  );
}

function FocusedOnboardingHeader({
  title,
  headerBadge,
  isLargeText,
  onToggleLargeText,
}: {
  title: string;
  headerBadge: string | null;
  isLargeText: boolean;
  onToggleLargeText?: (() => void) | undefined;
}) {
  return (
    <header className={`${styles.header} ${styles.headerFocused}`}>
      <div className={styles.focusedBrandGroup}>
        <span className={styles.focusedLogoBadge} aria-hidden="true">
          <img
            src="/welcome-assets/logo-anmongi.webp"
            alt=""
            width={28}
            height={28}
            decoding="async"
            className={styles.focusedLogoImg}
          />
        </span>
        <div className={styles.focusedTitleRow}>
          <h1 className={styles.pageTitle}>{title}</h1>
          {headerBadge ? (
            <span className={styles.headerBadge}>{headerBadge}</span>
          ) : null}
        </div>
      </div>

      <div className={styles.focusedActions}>
        {onToggleLargeText ? (
          <button
            type="button"
            role="switch"
            aria-checked={isLargeText}
            className={styles.focusedTextToggle}
            onClick={onToggleLargeText}
          >
            <span className={styles.focusedAa} aria-hidden="true">
              Aa
            </span>
            <span className={styles.focusedTextLabel}>Chữ lớn</span>
            <span className={styles.srOnly}>{isLargeText ? "Bật" : "Tắt"}</span>
          </button>
        ) : null}
        <LogoutButton label="Đăng xuất" variant="header" />
      </div>
    </header>
  );
}

function SubpageHeader({
  title,
  backLabel,
  showNotificationButton,
  hasUnreadNotification,
  onOpenNotifications,
  onBack,
}: {
  title: string;
  backLabel?: string | undefined;
  showNotificationButton: boolean;
  hasUnreadNotification: boolean;
  onOpenNotifications?: (() => void) | undefined;
  onBack: () => void;
}) {
  return (
    <header className={`${styles.header} ${styles.headerSubpage}`}>
      <div className={styles.breadcrumbBar}>
        <nav className={styles.breadcrumbTrail} aria-label="Đường dẫn trang">
          <button type="button" className={styles.backButton} onClick={onBack}>
            <ShellIcon name="back" />
            <span>{backLabel ?? "Quay lại"}</span>
          </button>
          <span className={styles.breadcrumbCurrent} aria-current="page">
            <span className={styles.breadcrumbSep} aria-hidden="true">
              /
            </span>
            <span className={styles.breadcrumbCurrentText}>{title}</span>
          </span>
        </nav>
        {showNotificationButton && onOpenNotifications ? (
          <NotificationActionButton
            hasUnreadNotification={hasUnreadNotification}
            onClick={onOpenNotifications}
          />
        ) : null}
      </div>
      <h1 className={styles.pageTitle}>{title}</h1>
    </header>
  );
}

export function ShellHeader(props: ShellHeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const showNotif = props.showNotificationButton ?? true;
  const hasUnread = props.hasUnreadNotification ?? false;

  if (props.focusedOnboarding) {
    return (
      <FocusedOnboardingHeader
        title={props.title}
        headerBadge={props.headerBadge ?? null}
        isLargeText={props.isLargeText ?? false}
        onToggleLargeText={props.onToggleLargeText}
      />
    );
  }
  if (props.isTodayHeader) {
    return (
      <TodayHeader
        hasUnreadNotification={hasUnread}
        onOpenNotifications={showNotif ? props.onOpenNotifications : undefined}
      />
    );
  }
  if (props.showBackButton) {
    return (
      <SubpageHeader
        title={props.title}
        backLabel={props.backLabel}
        showNotificationButton={showNotif}
        hasUnreadNotification={hasUnread}
        onOpenNotifications={props.onOpenNotifications}
        onBack={() =>
          void navigate(
            props.backTo ??
              (location.key === "default" ? "/today" : (-1 as never)),
          )
        }
      />
    );
  }
  return (
    <header className={styles.header}>
      <div className={styles.headerLeft}>
        <h1 className={styles.pageTitle}>{props.title}</h1>
      </div>
      {showNotif && props.onOpenNotifications ? (
        <NotificationActionButton
          hasUnreadNotification={hasUnread}
          onClick={props.onOpenNotifications}
        />
      ) : null}
    </header>
  );
}
