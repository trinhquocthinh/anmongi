interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly 0: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike {
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

/**
 * Ghép các đoạn từ SpeechRecognition theo ranh giới mềm (khoảng trắng),
 * tách rõ phần đã chốt (isFinal) và phần tạm (interim), đồng thời khử lặp
 * dạng cộng dồn prefix của Android Chrome ("mua cá" -> "mua cá điêu hồng").
 */
export function buildTranscriptFromEvent(
  event: SpeechRecognitionEventLike,
): string {
  const finalParts: string[] = [];
  const interimParts: string[] = [];
  for (let i = 0; i < event.results.length; i += 1) {
    const res = event.results[i];
    if (!res) continue;
    const chunk = res[0]?.transcript?.trim();
    if (!chunk) continue;
    if (res.isFinal) {
      const prev = finalParts[finalParts.length - 1];
      if (!prev) {
        finalParts.push(chunk);
      } else {
        const prevLow = prev.toLocaleLowerCase("vi");
        const chunkLow = chunk.toLocaleLowerCase("vi");
        if (chunkLow === prevLow || prevLow.startsWith(chunkLow)) {
          continue;
        }
        if (chunkLow.startsWith(prevLow)) {
          finalParts[finalParts.length - 1] = chunk;
        } else {
          finalParts.push(chunk);
        }
      }
    } else {
      interimParts.push(chunk);
    }
  }
  return [...finalParts, ...interimParts].join(" ").trim();
}
