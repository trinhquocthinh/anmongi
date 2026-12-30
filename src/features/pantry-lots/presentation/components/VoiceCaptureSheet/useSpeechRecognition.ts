import { useEffect, useRef, useState } from "react";
import {
  getSpeechRecognitionCtor,
  buildTranscriptFromEvent,
  type SpeechRecognitionLike,
} from "./speechRecognition";
function useRecognitionState() {
  const [isListening, setIsListening] = useState(false);
  const [committedTurns, setCommittedTurns] = useState<string[]>([]);
  const [activeTranscript, setActiveTranscript] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const activeTranscriptRef = useRef("");
  const sessionIdRef = useRef(0);
  const isHoldingRef = useRef(false);
  const isSupported = getSpeechRecognitionCtor() !== null;

  return {
    isListening,
    setIsListening,
    committedTurns,
    setCommittedTurns,
    activeTranscript,
    setActiveTranscript,
    errorText,
    setErrorText,
    recognitionRef,
    activeTranscriptRef,
    sessionIdRef,
    isHoldingRef,
    isSupported,
  };
}
type RecognitionState = ReturnType<typeof useRecognitionState>;
function commitActiveTurn(state: RecognitionState) {
  const { setCommittedTurns, setActiveTranscript, activeTranscriptRef } = state;
  const pending = activeTranscriptRef.current.trim();
  if (!pending) return;
  activeTranscriptRef.current = "";
  setActiveTranscript("");
  setCommittedTurns((prev) => [...prev, pending]);
}
function stopRecognition(state: RecognitionState) {
  const { setIsListening, recognitionRef, sessionIdRef, isHoldingRef } = state;
  isHoldingRef.current = false;
  sessionIdRef.current += 1;
  const rec = recognitionRef.current;
  recognitionRef.current = null;
  if (rec) {
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.stop();
    } catch {
      // ignore if already stopped
    }
  }
  commitActiveTurn(state);
  setIsListening(false);
}
function startRecognition(state: RecognitionState) {
  const {
    setIsListening,
    setErrorText,
    recognitionRef,
    sessionIdRef,
    isHoldingRef,
  } = state;
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    setErrorText(
      "Trình duyệt này chưa hỗ trợ ghi âm trực tiếp. Bạn bấm Gõ tay để nhập hoặc dùng micro trên bàn phím nhé.",
    );
    return;
  }
  if (isHoldingRef.current) return;
  stopRecognition(state);
  isHoldingRef.current = true;
  setErrorText(null);
  const sessionId = sessionIdRef.current + 1;
  sessionIdRef.current = sessionId;
  const recognition = new Ctor();
  recognition.lang = "vi-VN";
  recognition.continuous = true;
  recognition.interimResults = true;
  bindRecognition(state, recognition, sessionId);
  recognitionRef.current = recognition;
  try {
    recognition.start();
    setIsListening(true);
  } catch {
    recognitionRef.current = null;
    isHoldingRef.current = false;
    setIsListening(false);
    setErrorText("Không mở được micro lúc này. Bạn bấm Gõ tay nhé.");
  }
}
function bindRecognition(
  state: RecognitionState,
  recognition: SpeechRecognitionLike,
  sessionId: number,
) {
  const {
    setIsListening,
    setActiveTranscript,
    setErrorText,
    recognitionRef,
    activeTranscriptRef,
    sessionIdRef,
    isHoldingRef,
  } = state;
  recognition.onresult = (event) => {
    if (sessionId !== sessionIdRef.current) return;
    const next = buildTranscriptFromEvent(event);
    activeTranscriptRef.current = next;
    setActiveTranscript(next);
  };
  recognition.onerror = (event) => {
    if (sessionId !== sessionIdRef.current) return;
    isHoldingRef.current = false;
    setIsListening(false);
    if (
      event.error === "not-allowed" ||
      event.error === "service-not-allowed"
    ) {
      setErrorText(
        "Chưa có quyền dùng micro. Bạn có thể cấp quyền hoặc bấm Gõ tay nhé.",
      );
    } else if (event.error === "network") {
      setErrorText(
        "Cần kết nối mạng để nhận diện giọng nói. Bạn bấm Gõ tay để nhập ngoại tuyến nhé.",
      );
    } else if (event.error !== "aborted" && event.error !== "no-speech") {
      setErrorText(
        "Chưa nghe rõ giọng nói. Bạn giữ nút micro thử lại hoặc Gõ tay.",
      );
    }
  };
  recognition.onend = () => {
    if (sessionId !== sessionIdRef.current) return;
    recognitionRef.current = null;
    isHoldingRef.current = false;
    commitActiveTurn(state);
    setIsListening(false);
  };
}
export function useSpeechRecognition() {
  const state = useRecognitionState();
  const { isHoldingRef, sessionIdRef, recognitionRef } = state;
  useEffect(() => {
    return () => {
      isHoldingRef.current = false;
      sessionIdRef.current += 1;
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      if (rec) {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        try {
          rec.abort();
        } catch {
          // ignore cleanup error
        }
      }
    };
  }, [isHoldingRef, sessionIdRef, recognitionRef]);
  return {
    ...state,
    startRecognition: () => startRecognition(state),
    stopRecognition: () => stopRecognition(state),
  };
}
