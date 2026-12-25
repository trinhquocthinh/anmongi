export type NavIconName =
  "today" | "planned" | "pantry" | "shopping" | "settings" | "back";

const ICON_PATHS: Record<NavIconName, string> = {
  today: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 2v2M12 20v2M2 12h2M20 12h2",
  planned: "M4 7h16M4 12h16M4 17h10",
  pantry:
    "M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM4 11h16",
  shopping: "M5 7h14l-1.5 11h-11L5 7ZM9 7V5a3 3 0 0 1 6 0v2",
  settings: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 3v2M12 19v2M3 12h2M19 12h2",
  back: "M15 6l-6 6 6 6",
};

interface ShellIconProps {
  name: NavIconName;
}

export function ShellIcon({ name }: ShellIconProps) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        d={ICON_PATHS[name]}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
