import type { RefObject } from "react";
import { BottomSheet } from "../../../../../shared/components/BottomSheet";
import type { ParsedPantryItem } from "../../../domain/parsePantryText";
import { useVoiceCapture } from "./useVoiceCapture";
// VoiceDock nạp kitchenUi trước CSS của khung này; đổi thứ tự thì nút "Gõ tay" lệch cao.
import { VoiceDock } from "./VoiceDock";
import { VoiceDetection } from "./VoiceDetection";
import styles from "./VoiceCaptureSheet.module.css";
export interface VoiceCaptureSheetProps {
  open: boolean;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  onSwitchToManual: () => void;
  onCaptured: (items: ParsedPantryItem[]) => void;
}

function VoiceCaptureContent({
  onCaptured,
  onSwitchToManual,
}: Pick<VoiceCaptureSheetProps, "onCaptured" | "onSwitchToManual">) {
  const state = useVoiceCapture(onCaptured);
  const { displayCaption, errorText } = state;
  return (
    <div className={styles.layout}>
      {/* Upper zone: detected food chips + ephemeral caption */}
      <div className={styles.upperZone}>
        <VoiceDetection {...state} />

        {displayCaption ? (
          <div className={styles.transcriptCaption}>
            <div className={styles.transcriptCaptionTitle}>
              Câu vừa nghe (tạm thời, không lưu):
            </div>
            <p className={styles.transcriptCaptionText}>{displayCaption}</p>
          </div>
        ) : null}

        {errorText ? (
          <p role="alert" className={styles.errorText}>
            {errorText}
          </p>
        ) : null}
      </div>

      {/* Bottom thumb-zone dock (Mẫu 3): Separate Continue CTA + [Gõ tay] [Giữ để nói] */}
      <VoiceDock state={state} onSwitchToManual={onSwitchToManual} />
    </div>
  );
}
export function VoiceCaptureSheet({
  open,
  fallbackFocusRef,
  onClose,
  onSwitchToManual,
  onCaptured,
}: VoiceCaptureSheetProps) {
  return (
    <BottomSheet
      open={open}
      title="Bạn vừa mua gì?"
      headerBadge="Giọng nói"
      desktopVariant="modal"
      modalWidth="sm"
      fallbackFocusRef={fallbackFocusRef}
      onClose={onClose}
    >
      {open ? (
        <VoiceCaptureContent
          onCaptured={onCaptured}
          onSwitchToManual={onSwitchToManual}
        />
      ) : null}
    </BottomSheet>
  );
}
