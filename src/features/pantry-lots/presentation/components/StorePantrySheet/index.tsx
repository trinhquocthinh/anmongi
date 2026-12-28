import type { CreatePantryLotBatchResponse } from "@trinhquocthinh/contracts";
import { useEffect, type RefObject } from "react";
import { BottomSheet } from "../../../../../shared/components/BottomSheet";
import type { PantryLotsApi } from "../../../application/pantryLotsPort";
import {
  MAX_BASKET_LINES,
  chooseProduct,
  removeLine,
  toggleProduct,
} from "../../../domain/pantryBasket";
import { BasketFooter } from "./BasketFooter";
import { BasketLineRow } from "./BasketLineRow";
import { BasketTextInput } from "./BasketTextInput";
import { ProductPicker } from "./ProductPicker";
import { useBasketForm } from "./useBasketForm";
import styles from "./StorePantrySheet.module.css";

export interface StorePantrySheetProps {
  open: boolean;
  api: PantryLotsApi;
  onClose: () => void;
  onStored: (result: CreatePantryLotBatchResponse) => void;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
}

export function StorePantrySheet({
  open,
  api,
  onClose,
  onStored,
  fallbackFocusRef,
}: StorePantrySheetProps) {
  const form = useBasketForm(api, onStored);
  useEffect(() => {
    if (open) form.inputRef.current?.focus();
  }, [open, form.inputRef]);
  const close = () => {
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
      modalWidth="md"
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
        <BasketContent form={form} />
        <BasketFooter form={form} onDiscard={close} />
      </form>
    </BottomSheet>
  );
}

function BasketContent({ form }: { form: ReturnType<typeof useBasketForm> }) {
  return (
    <div className={styles.scrollArea}>
      <BasketTextInput
        value={form.text}
        disabled={form.store.isSubmitting}
        inputRef={form.inputRef}
        onChange={form.changeText}
        onAdd={form.addText}
      />
      <ProductPicker
        basket={form.basket}
        disabled={form.store.isSubmitting}
        onToggle={(p) =>
          form.accept(toggleProduct(form.basket, p, () => crypto.randomUUID()))
        }
      />
      <p aria-live="polite" aria-atomic="true">
        {form.basket.length} món trong giỏ
      </p>
      {form.notice.text && (
        <p key={form.notice.id} role="status">
          {form.notice.text}
        </p>
      )}
      <ul
        className={styles.basket}
        aria-label={`Giỏ món cần cất, tối đa ${MAX_BASKET_LINES} món`}
      >
        {form.basket.map((line) => (
          <BasketLineRow
            key={line.id}
            line={line}
            disabled={form.store.isSubmitting}
            actions={form.actions(line.id)}
            onRemove={() => form.changeBasket(removeLine(form.basket, line.id))}
            onChoose={(p) =>
              form.accept(chooseProduct(form.basket, line.id, p))
            }
          />
        ))}
      </ul>
    </div>
  );
}
