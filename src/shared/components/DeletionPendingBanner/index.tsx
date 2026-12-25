import styles from "./DeletionPendingBanner.module.css";

interface DeletionPendingBannerProps {
  householdUrl: string;
}

export function DeletionPendingBanner({
  householdUrl,
}: DeletionPendingBannerProps) {
  return (
    <div role="status" className={styles.banner}>
      <p className={styles.message}>
        Nhà mình đang trong 7 ngày chờ xóa. Bếp nhà tạm khóa ghi mới; bạn vẫn
        xem được dữ liệu. Chủ nhà có thể hủy xóa tại trang quản lý nhà.
      </p>
      <a href={householdUrl} className={styles.link}>
        Mở trang quản lý nhà
      </a>
    </div>
  );
}
