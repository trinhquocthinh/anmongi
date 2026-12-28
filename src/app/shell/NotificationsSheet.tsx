import type { KitchenStatusDto } from "@trinhquocthinh/contracts";
import { Link } from "react-router";
import { formatDefrostReminderHeading } from "../../features/kitchen-today/domain/kitchenTodayMeta";
import { BottomSheet } from "../../shared/components/BottomSheet";
import styles from "../AppShell.module.css";

interface NotificationsSheetProps {
  open: boolean;
  status: KitchenStatusDto | undefined;
  onClose: () => void;
}

export function NotificationsSheet({
  open,
  status,
  onClose,
}: NotificationsSheetProps) {
  const reminder = status?.openDefrostReminder ?? null;
  return (
    <BottomSheet open={open} title="Thông báo" onClose={onClose}>
      {reminder ? (
        <div className={styles.notificationCard}>
          <p className={styles.notificationTitle}>
            {formatDefrostReminderHeading(reminder)}
          </p>
          <p className={styles.notificationText}>
            Nhắc rã đông đang mở cho bữa sắp tới của bếp nhà.
          </p>
          <Link to="/today" className={styles.actionLink} onClick={onClose}>
            Xem trên Hôm nay
          </Link>
        </div>
      ) : (
        <div className={styles.notificationEmpty}>
          <p className={styles.notificationTitle}>Chưa có thông báo mới</p>
          <p className={styles.notificationText}>
            Khi có nhắc rã đông hoặc cập nhật từ bếp nhà, thông báo sẽ hiện ở
            đây.
          </p>
        </div>
      )}
    </BottomSheet>
  );
}
