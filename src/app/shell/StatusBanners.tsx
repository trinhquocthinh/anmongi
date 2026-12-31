import styles from "../AppShell.module.css";

interface StatusBannersProps {
  isOnline: boolean;
  isUnauthenticated: boolean;
  serviceUnavailableMessage: string | null;
  gateDowngradeMessage: string | null;
  pathname: string;
  onRetryStatus: () => void;
}

export function StatusBanners({
  isOnline,
  isUnauthenticated,
  serviceUnavailableMessage,
  gateDowngradeMessage,
  pathname,
  onRetryStatus,
}: StatusBannersProps) {
  const hasAny =
    !isOnline ||
    isUnauthenticated ||
    serviceUnavailableMessage !== null ||
    gateDowngradeMessage !== null;

  if (!hasAny) {
    return null;
  }

  const loginUrl = `/api/auth/start?returnTo=${encodeURIComponent(pathname)}`;

  return (
    <div className={styles.banners}>
      {!isOnline ? (
        <div role="status" className={styles.bannerWarning}>
          <span>
            Đang mất mạng — thao tác thêm, tick mua, đổi món, cất đồ hay
            check-in vẫn lưu trên máy và tự đồng bộ khi có sóng
          </span>
        </div>
      ) : null}

      {isUnauthenticated ? (
        <div role="status" className={styles.bannerDanger}>
          <span>Bạn cần đăng nhập lại.</span>
          <a href={loginUrl} className={styles.actionLink}>
            Đăng nhập lại
          </a>
        </div>
      ) : null}

      {serviceUnavailableMessage ? (
        <div role="status" className={styles.bannerWarning}>
          <span>{serviceUnavailableMessage}</span>
          <button
            type="button"
            className={styles.actionButton}
            onClick={onRetryStatus}
          >
            Thử lại
          </button>
        </div>
      ) : null}

      {gateDowngradeMessage ? (
        <div role="status" className={styles.bannerInfo}>
          <span>{gateDowngradeMessage}</span>
        </div>
      ) : null}
    </div>
  );
}
