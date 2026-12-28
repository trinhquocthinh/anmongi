import type { IngredientDto } from "@trinhquocthinh/contracts";
import { useId, type RefObject } from "react";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { formatDayMonth } from "../../../domain/pantryDates";
import { PANTRY_INPUT_PRIVACY_HINT } from "../../../domain/pantryLabels";
import pantryStyles from "../pantry.module.css";
import styles from "./QuickAddLotSheet.module.css";

function ExpiryDateInput({
  expiryDate,
  disabled,
  onChangeExpiry,
}: {
  expiryDate: string;
  disabled: boolean;
  onChangeExpiry: (value: string) => void;
}) {
  const expiryId = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={expiryId} className={styles.fieldLabelMuted}>
        Ngày in trên bao bì
      </label>
      <input
        id={expiryId}
        type="date"
        value={expiryDate}
        disabled={disabled}
        className={styles.dateInput}
        onChange={(e) => onChangeExpiry(e.target.value)}
      />
    </div>
  );
}

interface NameAndDateRowProps {
  value: string;
  expiryDate: string;
  ingredients: readonly IngredientDto[];
  disabled: boolean;
  error: string | null;
  inputRef: RefObject<HTMLInputElement | null>;
  onChangeLabel: (value: string) => void;
  onChangeExpiry: (value: string) => void;
}

export function NameAndDateRow({
  value,
  expiryDate,
  ingredients,
  disabled,
  error,
  inputRef,
  onChangeLabel,
  onChangeExpiry,
}: NameAndDateRowProps) {
  const baseId = useId();
  const hintId = `${baseId}-hint`;
  const errId = `${baseId}-err`;

  return (
    <div className={styles.topInputGroup}>
      <div className={styles.nameDateGrid}>
        <div className={styles.field}>
          <label htmlFor={`${baseId}-name`} className={styles.fieldLabel}>
            Tên nguyên liệu
          </label>
          <input
            ref={inputRef}
            id={`${baseId}-name`}
            type="text"
            autoComplete="off"
            list={`${baseId}-list`}
            placeholder="Ví dụ: Thịt ba chỉ, cá lóc..."
            value={value}
            disabled={disabled}
            aria-describedby={error ? `${hintId} ${errId}` : hintId}
            className={styles.softInput}
            onChange={(e) => onChangeLabel(e.target.value)}
          />
          <datalist id={`${baseId}-list`}>
            {ingredients.map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>
        </div>
        <ExpiryDateInput
          expiryDate={expiryDate}
          disabled={disabled}
          onChangeExpiry={onChangeExpiry}
        />
      </div>
      <p id={hintId} className={styles.privacyHint}>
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

export function QuickAddSubmitBar({
  previewDate,
  generalError,
  isSubmitting,
}: {
  previewDate: string | null;
  generalError: string | null;
  isSubmitting: boolean;
}) {
  return (
    <>
      {previewDate ? (
        <p className={styles.previewPill}>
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
