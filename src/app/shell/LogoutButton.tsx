import { lazy, Suspense, useState } from "react";
import styles from "./LogoutButton.module.css";

const ConfirmDialog = lazy(async () => {
  const { LocalLogoutConfirmDialog } =
    await import("../../shared/components/LocalLogoutConfirmDialog");
  return { default: LocalLogoutConfirmDialog };
});

interface LogoutButtonProps {
  label: string;
  variant?: "default" | "header";
  className?: string | undefined;
  onRedirect?: ((url: string) => void) | undefined;
}

function redirectToRoot(url: string): void {
  window.location.replace(url);
}

export function LogoutButton({
  label,
  variant = "default",
  className,
  onRedirect = redirectToRoot,
}: LogoutButtonProps) {
  const [open, setOpen] = useState(false);

  const baseButtonClass =
    variant === "header" ? styles.buttonHeader : styles.button;
  const wrapperClass =
    variant === "header" ? styles.wrapperHeader : styles.wrapper;

  return (
    <div className={wrapperClass}>
      <button
        type="button"
        disabled={open}
        className={
          className ? `${baseButtonClass} ${className}` : baseButtonClass
        }
        onClick={() => {
          setOpen(true);
        }}
      >
        {label}
      </button>
      {open ? (
        <Suspense fallback={<p role="status">Đang mở xác nhận…</p>}>
          <ConfirmDialog
            onClose={() => setOpen(false)}
            onRedirect={onRedirect}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
