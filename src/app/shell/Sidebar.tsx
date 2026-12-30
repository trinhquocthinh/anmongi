import { NavLink } from "react-router";
import styles from "../AppShell.module.css";
import { ShellIcon } from "./ShellIcons";
import { SIDEBAR_NAV_ITEMS } from "./TabBar";

const TOP_NAV_ITEMS = SIDEBAR_NAV_ITEMS.filter(
  (item) => item.to !== "/settings",
);

interface SidebarProps {
  isOnline: boolean;
}

function SidebarBrand() {
  return (
    <div className={styles.sidebarBrand}>
      <span className={styles.sidebarLogoBadge} aria-hidden="true">
        <img
          src="/welcome-assets/logo-anmongi.webp"
          alt=""
          width={28}
          height={28}
          decoding="async"
          className={styles.sidebarLogoImg}
        />
      </span>
      <div className={styles.sidebarBrandText}>
        <span className={styles.sidebarBrandTitle}>ANMONGI</span>
        <span className={styles.sidebarBrandSub}>Sổ tay bếp nhà</span>
      </div>
    </div>
  );
}

function SidebarFooter({ isOnline }: SidebarProps) {
  return (
    <div className={styles.sidebarFooter}>
      <NavLink
        to="/settings"
        className={({ isActive }) =>
          isActive
            ? `${styles.sidebarSettingsLink} ${styles.sidebarLinkActive}`
            : styles.sidebarSettingsLink
        }
      >
        <span className={styles.sidebarSettingsIcon}>
          <ShellIcon name="settings" />
        </span>
        <span className={styles.sidebarLinkLabel}>Cài đặt</span>
      </NavLink>

      <div
        className={
          isOnline
            ? styles.networkStatus
            : `${styles.networkStatus} ${styles.networkStatusOffline}`
        }
        role="status"
      >
        <span className={styles.networkDot} aria-hidden="true" />
        <span>{isOnline ? "Trực tuyến" : "Mất mạng"}</span>
      </div>
    </div>
  );
}

export function Sidebar({ isOnline }: SidebarProps) {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.sidebarTop}>
        <SidebarBrand />
        <nav className={styles.sidebarNav} aria-label="Điều hướng thanh bên">
          {TOP_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                isActive
                  ? `${styles.sidebarLink} ${styles.sidebarLinkActive}`
                  : styles.sidebarLink
              }
            >
              <span className={styles.sidebarIconSlot}>
                <ShellIcon name={item.icon} />
              </span>
              <span className={styles.sidebarLinkLabel}>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <SidebarFooter isOnline={isOnline} />
    </aside>
  );
}
