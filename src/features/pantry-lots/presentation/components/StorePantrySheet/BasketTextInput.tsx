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
    <div className={styles.inputGroup}>
      <label htmlFor={id}>Tên món cần cất</label>
      <textarea
        id={id}
        ref={inputRef}
        value={value}
        maxLength={500}
        rows={2}
        disabled={disabled}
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
      <p id={`${id}-hint`}>
        Chạm vào ô trên, rồi bấm micro trên bàn phím để đọc tên món
      </p>
      <p id={`${id}-privacy`}>{PANTRY_INPUT_PRIVACY_HINT}</p>
      <button
        type="button"
        disabled={disabled || !value.trim()}
        onClick={onAdd}
      >
        Thêm
      </button>
    </div>
  );
}
