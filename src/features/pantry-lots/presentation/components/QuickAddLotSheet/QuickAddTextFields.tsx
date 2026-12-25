import type { IngredientDto } from "@trinhquocthinh/contracts";
import { useId, type RefObject } from "react";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { formatDayMonth } from "../../../domain/pantryDates";
import { PANTRY_INPUT_PRIVACY_HINT } from "../../../domain/pantryLabels";
import pantryStyles from "../pantry.module.css";
import styles from "./QuickAddLotSheet.module.css";

export function LabelInputField({
  value,
  ingredients,
  disabled,
  error,
  inputRef,
  onChange,
}: {
  value: string;
  ingredients: readonly IngredientDto[];
  disabled: boolean;
  error: string | null;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
}) {
  const inputId = useId();
  const datalistId = useId();
  const hintId = useId();
  const errId = useId();

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.fieldLabel}>
        Tên nguyên liệu
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        autoComplete="off"
        list={datalistId}
        value={value}
        disabled={disabled}
        aria-describedby={error ? `${hintId} ${errId}` : hintId}
        className={ui.textInput}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={datalistId}>
        {ingredients.map((item) => (
          <option key={item.id} value={item.name} />
        ))}
      </datalist>
      <p id={hintId} className={`${ui.captionText} ${pantryStyles.mutedText}`}>
        {PANTRY_INPUT_PRIVACY_HINT}
      </p>
      {error ? (
        <p id={errId} role="alert" className={ui.actionAlert}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function QuickAddFormFooter({
  expiryDate,
  previewDate,
  generalError,
  isSubmitting,
  onChangeExpiry,
}: {
  expiryDate: string;
  previewDate: string | null;
  generalError: string | null;
  isSubmitting: boolean;
  onChangeExpiry: (value: string) => void;
}) {
  const expiryId = useId();
  return (
    <>
      <div className={styles.field}>
        <label htmlFor={expiryId} className={styles.fieldLabel}>
          Ngày in trên bao bì
        </label>
        <input
          id={expiryId}
          type="date"
          value={expiryDate}
          disabled={isSubmitting}
          className={ui.textInput}
          onChange={(e) => onChangeExpiry(e.target.value)}
        />
      </div>
      {previewDate ? (
        <p className={styles.preview}>
          {`Mốc kiểm tra dự kiến: ${formatDayMonth(previewDate)}`}
        </p>
      ) : null}
      {generalError ? (
        <p role="alert" className={ui.actionAlert}>
          {generalError}
        </p>
      ) : null}
      <button
        type="submit"
        className={`${pantryStyles.primaryButton} ${styles.fullWidthButton}`}
        disabled={isSubmitting}
        aria-busy={isSubmitting}
      >
        {isSubmitting ? "Đang cất…" : "Cất vào Bếp nhà"}
      </button>
    </>
  );
}
