import type { useVoiceCapture } from "./useVoiceCapture";
import ui from "../../../../../shared/styles/kitchenUi.module.css";
import { MicIcon, WaveBars } from "./VoiceIcons";
import styles from "./VoiceCaptureSheet.module.css";
type VoiceState = ReturnType<typeof useVoiceCapture>;
export function VoiceDock({
  state,
  onSwitchToManual,
}: {
  state: VoiceState;
  onSwitchToManual: () => void;
}) {
  const { basketItems, handleConfirm, stopRecognition } = state;
  return (
    <div className={styles.bottomDock}>
      {basketItems.length > 0 ? (
        <button
          type="button"
          className={`${ui.primaryButton} ${styles.continueButton}`}
          onClick={handleConfirm}
        >
          {`Tiếp tục vào Cất đồ · ${basketItems.length} món`}
        </button>
      ) : null}

      <div className={styles.dockRow}>
        <button
          type="button"
          className={`${ui.secondaryControl} ${styles.manualButton}`}
          onClick={() => {
            stopRecognition();
            onSwitchToManual();
          }}
        >
          Gõ tay
        </button>
        <PushToTalkButton {...state} />
      </div>
    </div>
  );
}

function PushToTalkButton({
  isListening,
  isSupported,
  basketItems,
  handlePointerDown,
  handlePointerEnd,
  handleKeyDown,
  handleKeyUp,
}: VoiceState) {
  return (
    <button
      type="button"
      aria-label={isListening ? "Đang nghe, thả tay để dừng" : "Giữ để nói"}
      aria-pressed={isListening}
      className={`${ui.primaryButton} ${styles.pttButton} ${
        isListening ? styles.pttButtonActive : ""
      }`}
      disabled={!isSupported}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
    >
      {isListening ? <WaveBars /> : <MicIcon />}
      <span>
        {isListening
          ? "Đang nghe… Thả để dừng"
          : !isSupported
            ? "Không hỗ trợ micro"
            : basketItems.length > 0
              ? "Giữ để nói thêm"
              : "Giữ để nói"}
      </span>
    </button>
  );
}
