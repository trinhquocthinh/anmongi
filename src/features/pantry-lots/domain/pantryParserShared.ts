import {
  normalizePantryName,
  type PantryProduct,
} from "@trinhquocthinh/contracts";
import {
  createPantryLexicon,
  stripPantryAccents,
  type PantryTerm,
} from "./pantryVocabulary";

export type ParsePantryMode = "typed" | "voice";

export type ParsedPantryItem =
  | { kind: "MATCHED"; label: string; product: PantryProduct }
  | { kind: "AMBIGUOUS"; label: string; candidates: readonly PantryProduct[] }
  | { kind: "UNKNOWN"; label: string }
  | { kind: "DRY_GOODS"; label: string };

export type Lexicon = ReturnType<typeof createPantryLexicon>;
export const accentedLexicon = createPantryLexicon(normalizePantryName);
export const plainLexicon = createPantryLexicon(stripPantryAccents);
export function labelOf(words: readonly string[]): string {
  const text = words.join(" ");
  return text.charAt(0).toLocaleUpperCase("vi") + text.slice(1);
}

export function toItem(
  term: PantryTerm,
  words: string[],
  unknown: boolean,
): ParsedPantryItem {
  const label = labelOf(words);
  if (unknown) return { kind: "UNKNOWN", label };
  if (term.dry) return { kind: "DRY_GOODS", label };
  if (term.products.length !== 1)
    return { kind: "AMBIGUOUS", label, candidates: term.products };
  return { kind: "MATCHED", label, product: term.products[0]! };
}

export function tokenizeWords(segment: string): string[] {
  return segment
    .replace(/(\d)(?=\p{L})/gu, "$1 ")
    .replace(/[^\p{L}\p{N}\s/]|(?<!\d)\/|\/(?!\d)/gu, " ")
    .split(/\s+/u)
    .filter(Boolean);
}
