import { useOfflineQueue } from "../../../shared/offline/useOfflineQueue";
import styles from "./SettingsPage.module.css";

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

export function SyncStatusGroup({ isOnline }: { isOnline: boolean }) {
  const { pendingCount } = useOfflineQueue();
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
            ? `Kết nối ổn định với bếp nhà · ${pendingCount} lệnh chờ gửi`
            : `Mất kết nối mạng · ${pendingCount} lệnh chờ gửi`}
        </p>
      </div>
    </section>
  );
}
