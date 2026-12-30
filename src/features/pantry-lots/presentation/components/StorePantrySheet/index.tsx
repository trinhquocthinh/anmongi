import type { CreatePantryLotBatchResponse } from "@trinhquocthinh/contracts";
import { useEffect, useState, type RefObject } from "react";
import { BottomSheet } from "../../../../../shared/components/BottomSheet";
import type { PantryLotsApi } from "../../../application/pantryLotsPort";
import { MAX_BASKET_LINES, toggleProduct } from "../../../domain/pantryBasket";
import type { ParsedPantryItem } from "../../../domain/parsePantryText";
import { BasketFooter } from "./BasketFooter";
import { BasketTextInput } from "./BasketTextInput";
import { BasketZonesView } from "./BasketZonesView";
import { ProductPicker } from "./ProductPicker";
import { useBasketForm } from "./useBasketForm";
import styles from "./StorePantrySheet.module.css";

export interface StorePantrySheetProps {
  open: boolean;
  api: PantryLotsApi;
  initialItems?: readonly ParsedPantryItem[] | null | undefined;
  onInitialItemsConsumed?: () => void;
  onClose: () => void;
  onStored: (result: CreatePantryLotBatchResponse) => void;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
}

function jumpToBasket() {
  const target =
    document.getElementById("pantry-triage") ??
    document.getElementById("pantry-basket-pane");
  target?.scrollIntoView?.({ behavior: "smooth", block: "start" });
}

export function StorePantrySheet({
  open,
  api,
  initialItems,
  onInitialItemsConsumed,
  onClose,
  onStored,
  fallbackFocusRef,
}: StorePantrySheetProps) {
  const form = useBasketForm(api, onStored);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);

  useStoreSheetEffects(open, initialItems, onInitialItemsConsumed, form);

  const close = () => {
    setEditingLineId(null);
    form.reset();
    onClose();
  };

  const tryClose = () => {
    if (form.basket.length) form.setConfirmClose(true);
    else close();
  };

  return (
    <BottomSheet
      open={open}
      title="Cất đồ vào tủ"
      preventClose={form.store.isSubmitting}
      desktopVariant="modal"
      modalWidth="lg"
      fallbackFocusRef={fallbackFocusRef}
      onClose={tryClose}
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void form.submit();
        }}
      >
        <BasketWorkspace
          form={form}
          editingLineId={editingLineId}
          onEditChange={setEditingLineId}
        />
        <BasketFooter
          form={form}
          onDiscard={close}
          onJumpToBasket={jumpToBasket}
        />
      </form>
    </BottomSheet>
  );
}

function useStoreSheetEffects(
  open: boolean,
  initialItems: StorePantrySheetProps["initialItems"],
  onInitialItemsConsumed: StorePantrySheetProps["onInitialItemsConsumed"],
  form: ReturnType<typeof useBasketForm>,
) {
  useEffect(() => {
    if (!open || !initialItems || initialItems.length === 0) return;
    form.addParsed(initialItems);
    onInitialItemsConsumed?.();
  }, [open, initialItems, form, onInitialItemsConsumed]);

  useEffect(() => {
    if (!open) return;
    const isCoarsePointer =
      typeof window !== "undefined" &&
      window.matchMedia?.("(pointer: coarse)")?.matches;
    if (!isCoarsePointer) form.inputRef.current?.focus();
  }, [open, form.inputRef]);
}

function BasketWorkspace({
  form,
  editingLineId,
  onEditChange,
}: {
  form: ReturnType<typeof useBasketForm>;
  editingLineId: string | null;
  onEditChange: (id: string | null) => void;
}) {
  return (
    <div className={styles.workspace}>
      <div className={styles.catalogPane}>
        <BasketTextInput
          value={form.text}
          disabled={form.store.isSubmitting}
          inputRef={form.inputRef}
          onChange={form.changeText}
          onAdd={form.addText}
        />
        {form.notice.text ? (
          <p key={form.notice.id} role="status" className={styles.noticePill}>
            {form.notice.text}
          </p>
        ) : null}
        <ProductPicker
          basket={form.basket}
          disabled={form.store.isSubmitting}
          onToggle={(p) =>
            form.accept(
              toggleProduct(form.basket, p, () => crypto.randomUUID()),
            )
          }
        />
      </div>

      <div id="pantry-basket-pane" className={styles.basketPane}>
        <div className={styles.basketHeader}>
          <p
            aria-live="polite"
            aria-atomic="true"
            className={styles.basketCount}
          >
            {form.basket.length} món trong tủ lạnh
          </p>
          <span className={styles.basketLimit}>
            Tối đa {MAX_BASKET_LINES} món
          </span>
        </div>
        <BasketZonesView
          form={form}
          editingLineId={editingLineId}
          onEditChange={onEditChange}
        />
      </div>
    </div>
  );
}
