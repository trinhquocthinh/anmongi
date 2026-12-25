import { Link, useOutletContext } from "react-router";
import { getAccountsUrls } from "../../accountsUrls";
import type { AppShellOutletContext } from "../../AppShell";
import { LogoutButton } from "../../shell/LogoutButton";
import styles from "./SettingsPage.module.css";

function AppSettingsGroup({
  isLargeText,
  onToggleLargeText,
}: {
  isLargeText: boolean;
  onToggleLargeText: () => void;
}) {
  return (
    <section className={styles.group}>
      <h2 className={styles.groupTitle}>Trên anmongi</h2>
      <div className={styles.list}>
        <button
          type="button"
          role="switch"
          aria-checked={isLargeText}
          className={styles.switchRow}
          onClick={onToggleLargeText}
        >
          <span className={styles.rowLabel}>Chữ lớn</span>
          <span className={styles.rowMeta}>{isLargeText ? "Bật" : "Tắt"}</span>
        </button>
        <Link to="/settings/kitchen-profile" className={styles.rowLink}>
          <span className={styles.rowLabel}>
            Hồ sơ bếp & Sở thích thành viên
          </span>
        </Link>
      </div>
    </section>
  );
}

function HouseholdSettingsGroup({ householdUrl }: { householdUrl: string }) {
  return (
    <section className={styles.group}>
      <h2 className={styles.groupTitle}>Nhà & dữ liệu chung</h2>
      <div className={styles.list}>
        <a href={householdUrl} className={styles.rowLink}>
          <span className={styles.rowLabel}>Thành viên & Lời mời</span>
        </a>
        <div className={styles.row}>
          <span className={styles.rowLabel}>Gói dịch vụ</span>
          <span className={styles.rowMeta}>Miễn phí</span>
        </div>
        <a href={householdUrl} className={styles.rowLink}>
          <span className={styles.rowLabel}>Xóa nhà</span>
        </a>
        <div className={styles.row}>
          <span className={styles.rowLabel}>
            Tải dữ liệu CSV và xóa tài khoản
          </span>
          <span className={styles.rowMeta}>Chưa mở</span>
        </div>
      </div>
    </section>
  );
}

function SessionSettingsGroup({ logoutUrl }: { logoutUrl: string }) {
  return (
    <section className={styles.group}>
      <h2 className={styles.groupTitle}>Phiên đăng nhập</h2>
      <div className={styles.list}>
        <div className={styles.actionRow}>
          <LogoutButton
            label="Đăng xuất khỏi anmongi"
            className={styles.logoutButton}
          />
        </div>
        <a href={logoutUrl} className={styles.rowLink}>
          <span className={styles.rowLabel}>Đăng xuất khỏi toàn bộ famizi</span>
        </a>
      </div>
    </section>
  );
}

export function SettingsPage() {
  const { isLargeText, toggleLargeText } =
    useOutletContext<AppShellOutletContext>();
  const { household, logout } = getAccountsUrls();

  return (
    <div className={styles.page}>
      <AppSettingsGroup
        isLargeText={isLargeText}
        onToggleLargeText={toggleLargeText}
      />
      <HouseholdSettingsGroup householdUrl={household} />
      <SessionSettingsGroup logoutUrl={logout} />
    </div>
  );
}
