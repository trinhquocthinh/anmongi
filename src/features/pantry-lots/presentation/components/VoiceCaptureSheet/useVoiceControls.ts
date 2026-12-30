import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import type { useSpeechRecognition } from "./useSpeechRecognition";
export function useVoiceControls({
  isSupported,
  startRecognition,
  stopRecognition,
  isHoldingRef,
}: ReturnType<typeof useSpeechRecognition>) {
  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!isSupported) {
      startRecognition();
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    startRecognition();
  };

  const handlePointerEnd = () => {
    if (isHoldingRef.current) {
      stopRecognition();
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if ((event.key === " " || event.key === "Enter") && !event.repeat) {
      event.preventDefault();
      startRecognition();
    }
  };

  const handleKeyUp = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      handlePointerEnd();
    }
  };

  return { handlePointerDown, handlePointerEnd, handleKeyDown, handleKeyUp };
}
