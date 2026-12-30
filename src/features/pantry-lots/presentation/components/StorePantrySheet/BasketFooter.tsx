import { useEffect, useRef, type RefObject } from "react";
import { getLineStatus } from "../../../domain/pantryBasket";
import type { useBasketForm } from "./useBasketForm";
import styles from "./StorePantrySheet.module.css";

function ConfirmDiscardBar({
  count,
  stayRef,
  onStay,
  onDiscard,
}: {
  count: number;
  stayRef: RefObject<HTMLButtonElement | null>;
  onStay: () => void;
  onDiscard: () => void;
}) {
  return (
    <div role="group" aria-label="Xác nhận thoát" className={styles.confirmBox}>
      <p>{`Bỏ ${count} món chưa cất vào tủ lạnh?`}</p>
      <div className={styles.confirmActions}>
        <button
          type="button"
          className={styles.stayButton}
          onClick={onStay}
          ref={stayRef}
        >
          Ở lại
        </button>
        <button
          type="button"
          className={styles.discardButton}
          onClick={onDiscard}
        >
          Bỏ hết
        </button>
      </div>
    </div>
  );
}

function formatZoneSummary(basket: ReturnType<typeof useBasketForm>["basket"]) {
  const ready = basket.filter((line) => getLineStatus(line) === "READY");
  const chiller = ready.filter((l) => l.storageZone === "CHILLER").length;
  const freezer = ready.filter((l) => l.storageZone === "FREEZER").length;
  const ambient = ready.filter(
    (l) => l.storageZone === "PANTRY_AMBIENT",
  ).length;
  return `Mát ${chiller} · Đông ${freezer} · Ngoài ${ambient}`;
}

function MobileSummaryBar({
  totalCount,
  unresolvedCount,
  zoneSummary,
  onJumpToBasket,
}: {
  totalCount: number;
  unresolvedCount: number;
  zoneSummary: string;
  onJumpToBasket: () => void;
}) {
  return (
    <div className={styles.mobileSummaryBar}>
      <span>{`${totalCount} món · ${zoneSummary}`}</span>
      <button
        type="button"
        className={styles.jumpButton}
        onClick={onJumpToBasket}
      >
        {unresolvedCount > 0 ? `Chọn ${unresolvedCount} món` : "Xem tủ lạnh"}
      </button>
    </div>
  );
}

interface BasketFooterProps {
  form: ReturnType<typeof useBasketForm>;
  onDiscard: () => void;
  onJumpToBasket: () => void;
}

function getSubmitLabel(form: ReturnType<typeof useBasketForm>) {
  if (form.store.isSubmitting) return "Đang cất…";
  if (form.unresolved.length) {
    return `Còn ${form.unresolved.length} món cần chọn`;
  }
  return `Cất ${form.basket.length} món`;
}

export function BasketFooter({
  form,
  onDiscard,
  onJumpToBasket,
}: BasketFooterProps) {
  const stayRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (form.confirmClose) stayRef.current?.focus();
  }, [form.confirmClose]);

  const zoneSummary = formatZoneSummary(form.basket);
  const submitClass =
    form.unresolved.length > 0
      ? `${styles.storeButton} ${styles.storeButtonWarn}`
      : styles.storeButton;

  return (
    <div className={styles.footer}>
      {form.confirmClose ? (
        <ConfirmDiscardBar
          count={form.basket.length}
          stayRef={stayRef}
          onStay={() => {
            form.setConfirmClose(false);
            form.inputRef.current?.focus();
          }}
          onDiscard={onDiscard}
        />
      ) : null}
      {form.store.errorMessage ? (
        <p role="alert" className={styles.error}>
          {form.store.errorMessage}
        </p>
      ) : null}
      {form.basket.length > 0 ? (
        <MobileSummaryBar
          totalCount={form.basket.length}
          unresolvedCount={form.unresolved.length}
          zoneSummary={zoneSummary}
          onJumpToBasket={onJumpToBasket}
        />
      ) : null}
      <div className={styles.footerMain}>
        <span className={styles.desktopSummary}>{zoneSummary}</span>
        <button
          type="submit"
          className={submitClass}
          disabled={form.store.isSubmitting}
          aria-busy={form.store.isSubmitting}
        >
          {getSubmitLabel(form)}
        </button>
      </div>
    </div>
  );
}
