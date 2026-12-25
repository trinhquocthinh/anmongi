import { Link, useLocation, useNavigate } from "react-router";
import styles from "../AppShell.module.css";
import { ShellIcon } from "./ShellIcons";

interface ShellHeaderProps {
  title: string;
  showBackButton: boolean;
}

export function ShellHeader({ title, showBackButton }: ShellHeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleBack = () => {
    // Mở thẳng bằng link thì chưa có màn trước trong ứng dụng.
    if (location.key === "default") {
      void navigate("/today");
    } else {
      void navigate(-1);
    }
  };

  return (
    <header className={styles.header}>
      <div className={styles.headerLeft}>
        {showBackButton ? (
          <button
            type="button"
            className={styles.backButton}
            onClick={handleBack}
          >
            <ShellIcon name="back" />
            <span>Quay lại</span>
          </button>
        ) : null}
        <h1 className={styles.pageTitle}>{title}</h1>
      </div>

      <Link
        to="/settings"
        className={styles.settingsIconLink}
        aria-label="Cài đặt"
      >
        <ShellIcon name="settings" />
      </Link>
    </header>
  );
}
