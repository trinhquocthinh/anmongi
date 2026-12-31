import styles from "./LocalLogoutConfirmDialog.module.css";

interface Props {
  count: number;
  busy: boolean;
  onSync: () => void;
  onLogout: () => void;
  onCancel: () => void;
}

export function LogoutDialogContent({
  count,
  busy,
  onSync,
  onLogout,
  onCancel,
}: Props) {
  return (
    <>
      {count > 0 ? (
        <p role="alert" className={styles.warning}>
          Máy này còn {count} thao tác chưa đồng bộ. Đăng xuất và xóa sẽ làm mất
          các thao tác này.
        </p>
      ) : (
        <p>
          Đăng xuất khỏi anmongi trên máy này? Bạn vẫn giữ đăng nhập ở tài khoản
          famizi và các ứng dụng khác.
        </p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          disabled={busy}
          onClick={count > 0 ? onSync : onLogout}
        >
          {busy
            ? "Đang xử lý…"
            : count > 0
              ? "Đồng bộ ngay rồi đăng xuất"
              : "Đăng xuất khỏi anmongi"}
        </button>
        <button type="button" data-autofocus disabled={busy} onClick={onCancel}>
          Hủy
        </button>
        {count > 0 ? (
          <button
            type="button"
            className={styles.danger}
            disabled={busy}
            onClick={onLogout}
          >
            Vẫn đăng xuất & xóa {count} thao tác
          </button>
        ) : null}
      </div>
    </>
  );
}
