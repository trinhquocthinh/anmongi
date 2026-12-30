import { conjunctions, stripPantryAccents } from "./pantryVocabulary";
import {
  accentedLexicon,
  plainLexicon,
  labelOf,
  toItem,
  tokenizeWords,
  type Lexicon,
  type ParsedPantryItem,
} from "./pantryParserShared";
function lexiconFor(words: string[], index: number): Lexicon {
  const end = words.findIndex(
    (word, at) =>
      at >= index && conjunctions.some((conjunction) => conjunction === word),
  );
  const segment = words.slice(index, end < 0 ? undefined : end).join(" ");
  return stripPantryAccents(segment) === segment
    ? plainLexicon
    : accentedLexicon;
}

function isQuantity(words: string[], index: number, lexicon: Lexicon): boolean {
  return (
    lexicon.numbers.has(words[index]!) &&
    [1, 2].some((size) =>
      lexicon.units.has(words.slice(index + 1, index + 1 + size).join(" ")),
    )
  );
}

function matchTerm(words: string[], index: number, lexicon: Lexicon) {
  for (
    let size = Math.min(lexicon.maxWords, words.length - index);
    size > 0;
    size--
  ) {
    const term = lexicon.terms.get(words.slice(index, index + size).join(" "));
    if (term && (size > 1 || !isQuantity(words, index, lexicon)))
      return { term, size };
  }
  return undefined;
}

function noiseSize(words: string[], index: number, lexicon: Lexicon): number {
  if (/^\d+(?:[.,/]\d+)?$/u.test(words[index]!)) return 1;
  for (let size = Math.min(2, words.length - index); size > 0; size--)
    if (lexicon.noise.has(words.slice(index, index + size).join(" ")))
      return size;
  return 0;
}

function readTerm(
  words: string[],
  index: number,
  lexicon: Lexicon,
  prefix: string[],
) {
  const match = matchTerm(words, index, lexicon)!;
  const label = [...prefix, ...words.slice(index, index + match.size)];
  let end = index + match.size;
  let unknown = prefix.length > 0;
  // Hậu tố tên chung được giữ trước khi xét tiền tố của món kế tiếp.
  const cooked = lexicon.cooking.has(words[end] ?? "");
  if (cooked || match.term.general) {
    while (end < words.length) {
      if (lexicon.conjunctions.has(words[end]!)) break;
      if (lexicon.cooking.has(words[end]!)) {
        label.push(words[end++]!);
        unknown = true;
        continue;
      }
      if (matchTerm(words, end, lexicon)) break;
      const noise = noiseSize(words, end, lexicon);
      if (noise) end += noise;
      else {
        label.push(words[end++]!);
        unknown = true;
      }
    }
  }
  return { item: toItem(match.term, label, unknown), end };
}

export function parseTypedSegment(segment: string): ParsedPantryItem[] {
  const words = tokenizeWords(segment);
  if (!words.some((word) => /\p{L}/u.test(word))) return [];
  let lexicon = lexiconFor(words, 0);
  const items: ParsedPantryItem[] = [];
  let prefix: string[] = [];
  let index = 0;
  while (index < words.length) {
    if (matchTerm(words, index, lexicon)) {
      const result = readTerm(words, index, lexicon, prefix);
      items.push(result.item);
      index = result.end;
      prefix = [];
      continue;
    }
    if (lexicon.conjunctions.has(words[index]!)) {
      if (prefix.length)
        items.push({ kind: "UNKNOWN", label: labelOf(prefix) });
      prefix = [];
      lexicon = lexiconFor(words, ++index);
      continue;
    }
    const noise = noiseSize(words, index, lexicon);
    if (noise) index += noise;
    else prefix.push(words[index++]!);
  }
  if (prefix.length) items.push({ kind: "UNKNOWN", label: labelOf(prefix) });
  return items;
}
