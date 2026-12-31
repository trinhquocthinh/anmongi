import { cleanSingleLineText } from "../../../shared/utils/prefill/cleanSingleLineText";
const MAX_PREFILL_TEXT_LENGTH = 200;
export function cleanPrefillText(text: string): string {
  return cleanSingleLineText(text, MAX_PREFILL_TEXT_LENGTH);
}
