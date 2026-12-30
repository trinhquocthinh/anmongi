import { useId, type RefObject } from "react";
import { PANTRY_INPUT_PRIVACY_HINT } from "../../../domain/pantryLabels";
import styles from "./StorePantrySheet.module.css";

export function BasketTextInput({
  value,
  disabled,
  inputRef,
  onChange,
  onAdd,
}: {
  value: string;
  disabled: boolean;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onChange: (text: string) => void;
  onAdd: () => void;
}) {
  const id = useId();
  return (
    <div className={styles.inputCard}>
      <label htmlFor={id} className={styles.inputLabel}>
        Tên món cần cất
      </label>
      <div className={styles.inputRow}>
        <textarea
          id={id}
          ref={inputRef}
          value={value}
          maxLength={500}
          rows={1}
          disabled={disabled}
          className={styles.textInput}
          aria-describedby={`${id}-hint ${id}-privacy`}
          placeholder="Ví dụ: ba rọi, đùi gà, rau muống"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onAdd();
            }
          }}
        />
        <button
          type="button"
          className={styles.addButton}
          disabled={disabled || !value.trim()}
          onClick={onAdd}
        >
          Thêm
        </button>
      </div>
      <p id={`${id}-hint`} className={styles.inputHint}>
        Chạm vào ô trên, rồi bấm micro trên bàn phím để đọc tên món
      </p>
      <p id={`${id}-privacy`} className={styles.inputPrivacy}>
        {PANTRY_INPUT_PRIVACY_HINT}
      </p>
    </div>
  );
}
