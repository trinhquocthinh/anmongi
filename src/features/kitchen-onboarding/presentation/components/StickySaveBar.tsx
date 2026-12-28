import styles from "./onboarding.module.css";

interface StickySaveBarProps {
  hasTabBar: boolean;
  isSettingsEdit: boolean;
  isSaving: boolean;
  submitError: string | null;
  onSave: () => void;
  onSkipWithDefaults: () => void;
}

export function StickySaveBar({
  hasTabBar,
  isSettingsEdit,
  isSaving,
  submitError,
  onSave,
  onSkipWithDefaults,
}: StickySaveBarProps) {
  const buttonLabel = isSettingsEdit ? "Lưu thay đổi" : "Lưu & Xem gợi ý món";
  return (
    <div
      className={
        hasTabBar
          ? `${styles.stickyBar} ${styles.stickyBarAboveTabBar}`
          : styles.stickyBar
      }
    >
      {submitError ? (
        <p role="alert" className={styles.alertMessage}>
          {submitError}
        </p>
      ) : null}
      <div className={styles.stickyBarRow}>
        {!isSettingsEdit ? (
          <p className={styles.defaultHint}>
            Đã điền sẵn mặc định — bạn có thể bấm lưu ngay và sửa lại sau trong
            Cài đặt.
          </p>
        ) : null}
        <div className={styles.stickyActions}>
          {!isSettingsEdit ? (
            <button
              type="button"
              className={styles.skipButton}
              disabled={isSaving}
              onClick={onSkipWithDefaults}
            >
              Bỏ qua, dùng mặc định
            </button>
          ) : null}
          <button
            type="button"
            className={styles.primaryButton}
            disabled={isSaving}
            aria-busy={isSaving}
            onClick={onSave}
          >
            {isSaving ? "Đang lưu…" : buttonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
