import { useMemo, useState } from "react";
import {
  parsePantryText,
  type ParsedPantryItem,
} from "../../../domain/parsePantryText";
import { stripPantryAccents } from "../../../domain/pantryVocabulary";
import { useSpeechRecognition } from "./useSpeechRecognition";
import { useVoiceControls } from "./useVoiceControls";
export function itemKey(item: ParsedPantryItem): string {
  return item.kind === "MATCHED"
    ? `M:${item.product.code}`
    : `${item.kind}:${stripPantryAccents(item.label)}`;
}

function useParsedVoice(
  committedTurns: string[],
  activeTranscript: string,
  removedKeys: ReadonlySet<string>,
) {
  const transcript = useMemo(
    () =>
      [...committedTurns, activeTranscript]
        .map((s) => s.trim())
        .filter(Boolean)
        .join("\n"),
    [committedTurns, activeTranscript],
  );

  const parsedItems = useMemo(
    () => (transcript ? parsePantryText(transcript, { mode: "voice" }) : []),
    [transcript],
  );

  const basketItems = useMemo(
    () =>
      parsedItems.filter(
        (item) => item.kind !== "DRY_GOODS" && !removedKeys.has(itemKey(item)),
      ),
    [parsedItems, removedKeys],
  );

  const dryGoodsLabels = useMemo(
    () =>
      parsedItems
        .filter((item) => item.kind === "DRY_GOODS")
        .map((item) => item.label),
    [parsedItems],
  );

  return { basketItems, dryGoodsLabels };
}
export function useVoiceCapture(
  onCaptured: (items: ParsedPantryItem[]) => void,
) {
  const speech = useSpeechRecognition();
  const { committedTurns, activeTranscript, stopRecognition } = speech;
  const [removedKeys, setRemovedKeys] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const { basketItems, dryGoodsLabels } = useParsedVoice(
    committedTurns,
    activeTranscript,
    removedKeys,
  );
  const handleRemoveChip = (key: string) => {
    setRemovedKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const handleConfirm = () => {
    if (basketItems.length === 0) return;
    stopRecognition();
    onCaptured(basketItems);
  };

  const displayCaption = useMemo(
    () =>
      [...committedTurns, activeTranscript]
        .map((s) => s.trim())
        .filter(Boolean)
        .join(" · "),
    [committedTurns, activeTranscript],
  );

  return {
    ...speech,
    ...useVoiceControls(speech),
    basketItems,
    dryGoodsLabels,
    displayCaption,
    handleRemoveChip,
    handleConfirm,
  };
}
