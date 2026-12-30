import { NavLink } from "react-router";
import styles from "../AppShell.module.css";
import { ShellIcon, type NavIconName } from "./ShellIcons";

export interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly icon: NavIconName;
}

export const SIDEBAR_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { to: "/today", label: "Hôm nay", icon: "today" },
  { to: "/planned-dishes", label: "Món sắp nấu", icon: "planned" },
  { to: "/pantry", label: "Tủ lạnh", icon: "pantry" },
  { to: "/shopping-list", label: "Đi chợ", icon: "shopping" },
  { to: "/settings", label: "Cài đặt", icon: "settings" },
];

const MOBILE_LEFT_TABS: ReadonlyArray<NavItem> = [
  { to: "/today", label: "Hôm nay", icon: "today" },
  { to: "/pantry", label: "Tủ lạnh", icon: "pantry" },
];

const MOBILE_RIGHT_TABS: ReadonlyArray<NavItem> = [
  { to: "/shopping-list", label: "Đi chợ", icon: "shopping" },
  { to: "/settings", label: "Cài đặt", icon: "settings" },
];

export interface TabBarProps {
  onQuickAdd?: () => void;
  isReadOnly?: boolean;
}

function TabNavLink({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        isActive ? `${styles.tabLink} ${styles.tabLinkActive}` : styles.tabLink
      }
    >
      <span className={styles.tabIconWrap}>
        <ShellIcon name={item.icon} />
      </span>
      <span className={styles.tabLabel}>{item.label}</span>
    </NavLink>
  );
}

export function TabBar({ onQuickAdd, isReadOnly = false }: TabBarProps) {
  return (
    <nav className={styles.tabBar} aria-label="Điều hướng chính">
      {MOBILE_LEFT_TABS.map((item) => (
        <TabNavLink key={item.to} item={item} />
      ))}
      <div className={styles.tabPlusSlot}>
        <button
          type="button"
          className={styles.tabPlusButton}
          aria-label="Cất đồ vào tủ bằng giọng nói"
          disabled={isReadOnly}
          onClick={onQuickAdd}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        <span className={styles.tabPlusLabel} aria-hidden="true">
          Cất đồ
        </span>
      </div>
      {MOBILE_RIGHT_TABS.map((item) => (
        <TabNavLink key={item.to} item={item} />
      ))}
    </nav>
  );
}
