import type { useVoiceCapture } from "./useVoiceCapture";
import { itemKey } from "./useVoiceCapture";
import styles from "./VoiceCaptureSheet.module.css";
type VoiceState = ReturnType<typeof useVoiceCapture>;
export function VoiceDetectedItems({
  basketItems,
  handleRemoveChip,
}: VoiceState) {
  return (
    <div className={styles.chipList} role="list">
      {basketItems.map((item) => {
        const key = itemKey(item);
        const isAmbiguous = item.kind === "AMBIGUOUS";
        return (
          <span
            key={key}
            role="listitem"
            className={`${styles.detectedChip} ${
              isAmbiguous ? styles.detectedChipAmbiguous : ""
            }`}
          >
            <span>
              {item.label}
              {isAmbiguous ? " · chọn loại" : ""}
            </span>
            <button
              type="button"
              className={styles.chipRemoveBtn}
              aria-label={`Bỏ ${item.label}`}
              onClick={() => handleRemoveChip(key)}
            >
              ✕
            </button>
          </span>
        );
      })}
    </div>
  );
}
