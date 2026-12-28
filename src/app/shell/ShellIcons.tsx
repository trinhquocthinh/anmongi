import styles from "../AppShell.module.css";

export type NavIconName =
  "today" | "planned" | "pantry" | "shopping" | "settings" | "bell" | "back";

const ICON_3D_SRC: Partial<Record<NavIconName, string>> = {
  today: "/nav-icons/today.webp",
  planned: "/nav-icons/planned.webp",
  pantry: "/nav-icons/pantry.webp",
  shopping: "/nav-icons/shopping.webp",
  settings: "/nav-icons/settings.webp",
  bell: "/nav-icons/notification.webp",
};

interface ShellIconProps {
  name: NavIconName;
}

export function ShellIcon({ name }: ShellIconProps) {
  const src3d = ICON_3D_SRC[name];
  if (src3d) {
    return (
      <img
        src={src3d}
        alt=""
        aria-hidden="true"
        width={48}
        height={48}
        decoding="async"
        className={styles.navIcon3d}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </svg>
  );
}
