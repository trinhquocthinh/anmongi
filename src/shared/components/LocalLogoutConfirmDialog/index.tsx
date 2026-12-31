import { useId, useState } from "react";
import { useOfflineQueue } from "../../offline/useOfflineQueue";
import { logoutSession } from "./logoutSession";
import { LogoutDialogContent } from "./LogoutDialogContent";
import { useModalDialog } from "./useModalDialog";
import styles from "./LocalLogoutConfirmDialog.module.css";

interface Props {
  onClose: () => void;
  onRedirect: (url: string) => void;
}

export function LocalLogoutConfirmDialog({ onClose, onRedirect }: Props) {
  const { records, loading, identity } = useOfflineQueue();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const titleId = useId();
  const dialog = useModalDialog(() => {
    if (!busy) onClose();
  }, !loading);

  async function logout(sync: boolean) {
    if (busy || loading) return;
    setBusy(true);
    setMessage(null);
    try {
      setMessage(
        await logoutSession(
          sync,
          identity?.accountId,
          records.length,
          onRedirect,
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      {...dialog}
      aria-labelledby={titleId}
      className={styles.dialog}
      aria-busy={busy || loading}
    >
      <h2 id={titleId}>Đăng xuất khỏi anmongi</h2>
      {loading ? (
        <p role="status">Đang kiểm tra thao tác trên máy…</p>
      ) : (
        <LogoutDialogContent
          count={records.length}
          busy={busy}
          onSync={() => {
            void logout(true);
          }}
          onLogout={() => {
            void logout(false);
          }}
          onCancel={onClose}
        />
      )}
      {message ? (
        <p role="alert">
          {message} <a href="/capture/review">Cần xác nhận lại</a>
        </p>
      ) : null}
      {busy ? <p role="status">Đang gửi…</p> : null}
    </dialog>
  );
}
