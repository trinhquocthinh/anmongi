import { NavLink } from "react-router";
import styles from "../AppShell.module.css";
import { ShellIcon, type NavIconName } from "./ShellIcons";

interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly icon: NavIconName;
}

export const PRIMARY_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { to: "/today", label: "Hôm nay", icon: "today" },
  { to: "/planned-dishes", label: "Món sắp nấu", icon: "planned" },
  { to: "/pantry", label: "Bếp nhà", icon: "pantry" },
  { to: "/shopping-list", label: "Đi chợ", icon: "shopping" },
  { to: "/settings", label: "Cài đặt", icon: "settings" },
];

export function TabBar() {
  return (
    <nav className={styles.tabBar} aria-label="Điều hướng chính">
      {PRIMARY_NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            isActive
              ? `${styles.tabLink} ${styles.tabLinkActive}`
              : styles.tabLink
          }
        >
          <span className={styles.tabIconWrap}>
            <ShellIcon name={item.icon} />
          </span>
          <span className={styles.tabLabel}>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
