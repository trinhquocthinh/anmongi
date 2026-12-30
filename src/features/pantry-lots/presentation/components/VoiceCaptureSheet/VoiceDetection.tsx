import type { useVoiceCapture } from "./useVoiceCapture";
import { VoiceDetectedItems } from "./VoiceDetectedItems";
import styles from "./VoiceCaptureSheet.module.css";
type VoiceState = ReturnType<typeof useVoiceCapture>;
export function VoiceDetection(state: VoiceState) {
  const { basketItems, displayCaption, dryGoodsLabels } = state;
  return (
    <div className={styles.detectedBox} aria-live="polite" aria-atomic="false">
      <div className={styles.detectedHeader}>
        <span className={styles.detectedLabel}>
          {basketItems.length > 0
            ? `Đã nhận ${basketItems.length} món`
            : "Món nhận diện được"}
        </span>
        {basketItems.length > 0 ? (
          <span className={styles.detectedHint}>Chạm ✕ để bỏ món</span>
        ) : null}
      </div>
      {basketItems.length > 0 ? (
        <VoiceDetectedItems {...state} />
      ) : (
        <p className={styles.detectedEmpty}>
          {displayCaption
            ? "Chưa nghe thấy tên thực phẩm nào. Bạn giữ nút micro đọc lại rõ tên món hoặc bấm Gõ tay nhé."
            : "Nhấn giữ nút micro phía dưới và đọc tự nhiên các món vừa mua. Bạn có thể giữ nhiều lần để nói thêm — các món cũ vẫn được giữ nguyên."}
        </p>
      )}
      {dryGoodsLabels.length > 0 ? (
        <p className={styles.dryGoodsNote}>
          {`Đồ khô không cần theo dõi tủ: ${dryGoodsLabels.join(", ")}`}
        </p>
      ) : null}
    </div>
  );
}
