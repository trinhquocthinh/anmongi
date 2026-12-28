import { Link, useOutletContext } from "react-router";
import { getAccountsUrls } from "../../accountsUrls";
import type { AppShellOutletContext } from "../../AppShell";
import { LogoutButton } from "../../shell/LogoutButton";
import styles from "./SettingsPage.module.css";

function ChevronRightIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={styles.rowIcon}
      aria-hidden="true"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={styles.rowIcon}
      aria-hidden="true"
    >
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function LargeTextSwitchRow({
  isLargeText,
  onToggleLargeText,
}: {
  isLargeText: boolean;
  onToggleLargeText: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLargeText}
      className={styles.switchRow}
      onClick={onToggleLargeText}
    >
      <span className={styles.rowBody}>
        <span className={styles.switchTitle}>Chữ lớn</span>
        <span className={styles.captionText}>
          Tăng cỡ chữ lên 19px và nút bấm ≥ 52×52px
        </span>
      </span>
      <span
        className={
          isLargeText
            ? `${styles.switchTrack} ${styles.switchTrackOn}`
            : styles.switchTrack
        }
        aria-hidden="true"
      >
        <span className={styles.switchThumb} />
      </span>
      <span className={styles.srOnly}>{isLargeText ? "Bật" : "Tắt"}</span>
    </button>
  );
}

function AppSettingsGroup({
  isLargeText,
  onToggleLargeText,
}: {
  isLargeText: boolean;
  onToggleLargeText: () => void;
}) {
  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.groupTitle}>Cài đặt chung</h2>
      </div>
      <div className={styles.list}>
        <LargeTextSwitchRow
          isLargeText={isLargeText}
          onToggleLargeText={onToggleLargeText}
        />

        <Link to="/settings/kitchen-profile" className={styles.rowLink}>
          <span className={styles.rowBody}>
            <span className={styles.rowLabel}>
              Hồ sơ bếp & Sở thích thành viên
            </span>
            <span className={styles.captionText}>
              Khẩu vị, số người ăn và món cần tránh
            </span>
          </span>
          <ChevronRightIcon />
        </Link>

        <Link to="/dishes" className={styles.rowLink}>
          <span className={styles.rowBody}>
            <span className={styles.rowLabel}>Sổ món của nhà</span>
            <span className={styles.captionText}>
              Món mồi có sẵn và món riêng của bếp nhà
            </span>
          </span>
          <ChevronRightIcon />
        </Link>
      </div>
    </section>
  );
}

function SyncStatusGroup({ isOnline }: { isOnline: boolean }) {
  return (
    <section className={`${styles.card} ${styles.cardPadded}`}>
      <h2 className={styles.groupTitle}>Đồng bộ & Ngoại tuyến trên máy</h2>
      <div className={styles.syncBody}>
        <span
          className={
            isOnline
              ? `${styles.statusBadge} ${styles.captionText} ${styles.statusBadgeSuccess}`
              : `${styles.statusBadge} ${styles.captionText} ${styles.statusBadgeWarning}`
          }
        >
          {isOnline ? <CheckCircleIcon /> : null}
          <span>{isOnline ? "Đã đồng bộ" : "Đang ngoại tuyến"}</span>
        </span>
        <p className={styles.captionText}>
          {isOnline
            ? "Kết nối ổn định với bếp nhà · 0 lệnh chờ gửi"
            : "Mất kết nối mạng · Dữ liệu trên máy vẫn được giữ"}
        </p>
      </div>
    </section>
  );
}

function HouseholdSettingsGroup({ householdUrl }: { householdUrl: string }) {
  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={styles.groupTitle}>Nhà & dữ liệu chung</h2>
        <p className={styles.captionText}>
          Đăng nhập & quản trị hộ tập trung tại famizi
        </p>
      </div>
      <div className={styles.list}>
        <a href={householdUrl} className={styles.rowLink}>
          <span className={styles.rowLabel}>Thành viên & Lời mời</span>
          <ExternalLinkIcon />
        </a>

        <div className={styles.row}>
          <span className={styles.rowLabel}>Gói dịch vụ</span>
          <span
            className={`${styles.statusBadge} ${styles.captionText} ${styles.statusBadgeSuccess}`}
          >
            Miễn phí
          </span>
        </div>

        <a href={householdUrl} className={styles.rowLink}>
          <span className={styles.rowLabel}>Xóa nhà</span>
          <ExternalLinkIcon />
        </a>

        <div className={styles.row}>
          <span className={styles.rowLabel}>
            Tải dữ liệu CSV và xóa tài khoản
          </span>
          <span
            className={`${styles.statusBadge} ${styles.captionText} ${styles.statusBadgeMuted}`}
          >
            Chưa mở
          </span>
        </div>
      </div>
    </section>
  );
}

function SessionSettingsGroup({ logoutUrl }: { logoutUrl: string }) {
  return (
    <section className={`${styles.card} ${styles.cardPadded}`}>
      <h2 className={styles.groupTitle}>Phiên đăng nhập</h2>
      <div className={styles.sessionActions}>
        <div className={styles.sessionLevel}>
          <LogoutButton
            label="Đăng xuất khỏi anmongi"
            className={styles.logoutButton}
          />
          <p className={styles.captionText}>
            Chỉ thoát trên ứng dụng này, giữ nguyên phiên famizi
          </p>
        </div>

        <a href={logoutUrl} className={styles.dangerLogoutLink}>
          Đăng xuất khỏi toàn bộ famizi
        </a>
      </div>
    </section>
  );
}

export function SettingsPage() {
  const { isOnline, isLargeText, toggleLargeText } =
    useOutletContext<AppShellOutletContext>();
  const { household, logout } = getAccountsUrls();

  return (
    <div className={styles.page}>
      <div className={styles.grid}>
        <div className={styles.column}>
          <AppSettingsGroup
            isLargeText={isLargeText}
            onToggleLargeText={toggleLargeText}
          />
          <HouseholdSettingsGroup householdUrl={household} />
        </div>
        <div className={styles.column}>
          <SyncStatusGroup isOnline={isOnline} />
          <SessionSettingsGroup logoutUrl={logout} />
        </div>
      </div>
    </div>
  );
}
