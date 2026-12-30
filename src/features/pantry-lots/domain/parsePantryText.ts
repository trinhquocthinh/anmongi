import { normalizePantryName } from "@trinhquocthinh/contracts";
import { parseTypedSegment } from "./parsePantryTyped";
import { parseVoiceText } from "./parsePantryVoice";
import type { ParsedPantryItem, ParsePantryMode } from "./pantryParserShared";
export type { ParsedPantryItem, ParsePantryMode } from "./pantryParserShared";
// Dấu / giữa hai chữ số là phân số, còn lại là dấu ngăn món.
const separators = /[,;+\n&]|(?<!\d)\/|\/(?!\d)/u;
export function parsePantryText(
  text: string,
  options?: { mode?: ParsePantryMode },
): ParsedPantryItem[] {
  if (options?.mode === "voice") {
    return parseVoiceText(text);
  }
  // Giữ xuống dòng để cắt đoạn trước khi gộp khoảng trắng.
  return text
    .normalize("NFC")
    .toLocaleLowerCase("vi")
    .split(separators)
    .flatMap((segment) => parseTypedSegment(normalizePantryName(segment)));
}
