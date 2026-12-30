import {
  getVietnamGreeting,
  getVietnamShortDate,
} from "../../features/kitchen-today/domain/kitchenTodayMeta";
import styles from "../AppShell.module.css";
import { ShellIcon } from "./ShellIcons";

export interface TodayHeaderProps {
  hasUnreadNotification: boolean;
  onOpenNotifications?: (() => void) | undefined;
}

export function TodayHeader({
  hasUnreadNotification,
  onOpenNotifications,
}: TodayHeaderProps) {
  const shortDate = getVietnamShortDate();
  const greeting = getVietnamGreeting();

  return (
    <header className={`${styles.header} ${styles.todayHeader}`}>
      <div className={styles.todayHeaderLeft}>
        <span className={styles.todayMobileLogo} aria-hidden="true">
          <img
            src="/welcome-assets/logo-anmongi.webp"
            alt=""
            width={34}
            height={34}
            decoding="async"
            className={styles.todayMobileLogoImg}
          />
        </span>
        <div className={styles.todayTitleGroup}>
          <div className={styles.todayTitleRow}>
            <h1 className={styles.todayPageTitle}>
              Hôm nay
              <span className={styles.todayTitleDesktopSuffix}>
                {" nhà mình ăn gì?"}
              </span>
            </h1>
            <span className={styles.todayDatePill}>{shortDate}</span>
          </div>
          <p className={styles.todaySubtitleMobile}>
            {`${shortDate} · ${greeting}`}
          </p>
          <p className={styles.todaySubtitleDesktop}>
            {`Bếp nhà famizi · ${greeting}`}
          </p>
        </div>
      </div>

      {onOpenNotifications ? (
        <div className={styles.todayHeaderActions}>
          <button
            type="button"
            className={styles.todayIconBtn}
            aria-label={
              hasUnreadNotification ? "Thông báo (có nhắc mới)" : "Thông báo"
            }
            onClick={onOpenNotifications}
          >
            <ShellIcon name="bell" />
            {hasUnreadNotification ? (
              <span
                className={styles.notificationBadgeDot}
                aria-hidden="true"
              />
            ) : null}
          </button>
        </div>
      ) : null}
    </header>
  );
}
