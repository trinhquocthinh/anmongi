import { useEffect, useRef } from "react";
import type { useBasketForm } from "./useBasketForm";
import styles from "./StorePantrySheet.module.css";

export function BasketFooter({
  form,
  onDiscard,
}: {
  form: ReturnType<typeof useBasketForm>;
  onDiscard: () => void;
}) {
  const stayRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (form.confirmClose) stayRef.current?.focus();
  }, [form.confirmClose]);
  return (
    <div className={styles.footer}>
      {form.confirmClose && (
        <div role="group" aria-label="Xác nhận bỏ giỏ">
          <p>{`Bỏ ${form.basket.length} món trong giỏ?`}</p>
          <button
            type="button"
            onClick={() => {
              form.setConfirmClose(false);
              form.inputRef.current?.focus();
            }}
            ref={stayRef}
          >
            Ở lại
          </button>
          <button type="button" onClick={onDiscard}>
            Bỏ giỏ
          </button>
        </div>
      )}
      {form.store.errorMessage && (
        <p role="alert" className={styles.error}>
          {form.store.errorMessage}
        </p>
      )}
      <button
        type="submit"
        className={styles.storeButton}
        disabled={form.store.isSubmitting}
        aria-busy={form.store.isSubmitting}
      >
        {form.store.isSubmitting
          ? "Đang cất…"
          : form.unresolved.length
            ? `Còn ${form.unresolved.length} món cần chọn`
            : `Cất ${form.basket.length} món`}
      </button>
    </div>
  );
}
