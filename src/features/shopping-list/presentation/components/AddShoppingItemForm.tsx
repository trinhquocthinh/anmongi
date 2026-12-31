import { useId, useState, type FormEvent } from "react";
import type {
  AddShoppingItemDraft,
  SupplyNeedDto,
} from "../../domain/shoppingListTypes";
import { PANTRY_INPUT_PRIVACY_HINT } from "../../../../shared/constants/pantryLabels";
import ui from "../../../../shared/styles/kitchenUi.module.css";
import styles from "./shoppingList.module.css";
export function AddShoppingItemForm({
  disabled,
  onAdd,
  errorMessage,
}: {
  disabled: boolean;
  onAdd: (draft: AddShoppingItemDraft) => Promise<SupplyNeedDto | null>;
  errorMessage: string | null;
}) {
  const [label, setLabel] = useState("");
  const id = useId();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (disabled) return;
    if (await onAdd({ label })) setLabel("");
  };
  return (
    <form className={ui.card} onSubmit={(e) => void submit(e)}>
      <label htmlFor={id}>Đồ cần mua</label>
      <div className={styles.controls}>
        <input
          id={id}
          type="text"
          className={ui.textInput}
          value={label}
          maxLength={200}
          disabled={disabled}
          onChange={(e) => setLabel(e.target.value)}
          aria-describedby={`${id}-hint ${id}-counter${errorMessage ? ` ${id}-error` : ""}`}
          aria-invalid={Boolean(errorMessage)}
        />
        <button
          type="submit"
          className={ui.secondaryControl}
          disabled={disabled}
        >
          + Thêm đồ cần mua
        </button>
      </div>
      <p id={`${id}-counter`} className={ui.captionText}>
        {label.length}/200
      </p>
      <p id={`${id}-hint`} className={ui.captionText}>
        {PANTRY_INPUT_PRIVACY_HINT}
      </p>
      {errorMessage && (
        <p id={`${id}-error`} role="alert" className={ui.actionAlert}>
          ⚠ {errorMessage}
        </p>
      )}
    </form>
  );
}
