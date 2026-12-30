import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import styles from "./BottomSheet.module.css";

export interface BottomSheetProps {
  open: boolean;
  title: string;
  headerBadge?: string;
  preventClose?: boolean;
  desktopVariant?: "drawer" | "modal";
  modalWidth?: "sm" | "md" | "lg";
  fallbackFocusRef?: RefObject<HTMLElement | null> | undefined;
  onClose: () => void;
  children: ReactNode;
}

function restoreFocusAfterClose(
  opener: HTMLElement | null,
  fallbackFocusRef?: RefObject<HTMLElement | null>,
) {
  if (opener && opener.isConnected) {
    opener.focus();
    return;
  }
  const fallback =
    fallbackFocusRef?.current ?? document.getElementById("main-content");
  if (fallback && fallback.isConnected) {
    fallback.focus();
  }
}

function useDialogSync(
  dialogRef: RefObject<HTMLDialogElement | null>,
  open: boolean,
  preventClose: boolean,
  onClose: () => void,
  fallbackFocusRef?: RefObject<HTMLElement | null>,
) {
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open) {
      wasOpenRef.current = true;
      if (document.activeElement instanceof HTMLElement) {
        openerRef.current = document.activeElement;
      }
      if (dialog && !dialog.open) dialog.showModal();
      return;
    }
    if (dialog?.open) dialog.close();
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    const opener = openerRef.current;
    openerRef.current = null;
    restoreFocusAfterClose(opener, fallbackFocusRef);
  }, [dialogRef, fallbackFocusRef, open]);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!preventClose) onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, preventClose, onClose]);
}

function SheetHeader({
  titleId,
  title,
  headerBadge,
  preventClose,
  onClose,
}: {
  titleId: string;
  title: string;
  headerBadge?: string | undefined;
  preventClose: boolean;
  onClose: () => void;
}) {
  return (
    <div className={styles.header}>
      <span className={styles.grabber} aria-hidden="true" />
      <div className={styles.headerRow}>
        <div className={styles.titleGroup}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {headerBadge ? (
            <span className={styles.headerBadge}>{headerBadge}</span>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Đóng"
          className={styles.closeButton}
          disabled={preventClose}
          onClick={onClose}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
    </div>
  );
}

export function BottomSheet({
  open,
  title,
  headerBadge,
  preventClose = false,
  desktopVariant = "drawer",
  modalWidth = "sm",
  fallbackFocusRef,
  onClose,
  children,
}: BottomSheetProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useDialogSync(dialogRef, open, preventClose, onClose, fallbackFocusRef);

  if (!open) return null;

  const tryClose = () => {
    if (!preventClose) onClose();
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) tryClose();
  };

  const widthClass =
    modalWidth === "lg"
      ? styles.dialogModalLg
      : modalWidth === "md"
        ? styles.dialogModalMd
        : "";
  const dialogClass =
    desktopVariant === "modal"
      ? `${styles.dialog} ${styles.dialogModal} ${widthClass}`
      : styles.dialog;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={dialogClass}
      onCancel={(event) => {
        event.preventDefault();
        tryClose();
      }}
      onClick={handleBackdropClick}
    >
      <div className={styles.sheet}>
        <SheetHeader
          titleId={titleId}
          title={title}
          headerBadge={headerBadge}
          preventClose={preventClose}
          onClose={tryClose}
        />
        <div className={styles.body}>{children}</div>
      </div>
    </dialog>
  );
}
