import { NavLink } from "react-router";
import styles from "../AppShell.module.css";
import { ShellIcon } from "./ShellIcons";
import { PRIMARY_NAV_ITEMS } from "./TabBar";

const SIDEBAR_ITEMS = [
  ...PRIMARY_NAV_ITEMS,
  { to: "/settings", label: "Cài đặt", icon: "settings" as const },
];

interface SidebarProps {
  isOnline: boolean;
  isLargeText: boolean;
  onToggleLargeText: () => void;
}

export function Sidebar({
  isOnline,
  isLargeText,
  onToggleLargeText,
}: SidebarProps) {
  return (
    <aside className={styles.sidebar}>
      <div>
        <div className={styles.sidebarBrand}>anmongi</div>
        <nav className={styles.sidebarNav} aria-label="Điều hướng thanh bên">
          {SIDEBAR_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                isActive
                  ? `${styles.sidebarLink} ${styles.sidebarLinkActive}`
                  : styles.sidebarLink
              }
            >
              <ShellIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className={styles.sidebarFooter}>
        <div className={styles.networkStatus} role="status">
          {isOnline ? "Trực tuyến" : "Mất mạng"}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isLargeText}
          className={styles.switchButton}
          onClick={onToggleLargeText}
        >
          <span>Chữ lớn</span>
          <span>{isLargeText ? "Bật" : "Tắt"}</span>
        </button>
      </div>
    </aside>
  );
}
