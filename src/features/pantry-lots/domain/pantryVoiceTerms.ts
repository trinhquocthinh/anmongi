import { voiceSpeechLexicon } from "./pantrySpeechLexicon";
import { stripPantryAccents, type PantryTerm } from "./pantryVocabulary";
import { accentedLexicon, plainLexicon } from "./pantryParserShared";
function isVoiceNumberToken(word: string): boolean {
  if (/^\d+(?:[.,/]\d+)?$/u.test(word)) return true;
  // Không ăn từ thực phẩm có dấu (nấm, nạm) thành số "năm".
  if (accentedLexicon.terms.has(word)) return false;
  if (
    accentedLexicon.numbers.has(word) ||
    voiceSpeechLexicon.extraSpokenNumbers.has(word)
  ) {
    return true;
  }
  return stripPantryAccents(word) === word && plainLexicon.numbers.has(word);
}

const EXPLICIT_STT_UNIT_SLIPS = new Set(["vĩ", "ki", "ki lo", "kilo"]);

function voiceUnitSize(words: string[], index: number): number {
  for (let size = Math.min(2, words.length - index); size > 0; size--) {
    const accented = words.slice(index, index + size).join(" ");
    if (accentedLexicon.units.has(accented)) return size;
    if (EXPLICIT_STT_UNIT_SLIPS.has(accented)) return size;
    const plain = stripPantryAccents(accented);
    if (voiceSpeechLexicon.extraUnits.has(plain) && plain === accented) {
      return size;
    }
    if (plain === accented && plainLexicon.units.has(plain)) {
      return size;
    }
  }
  return 0;
}

export function voiceQuantitySize(words: string[], index: number): number {
  const first = words[index];
  if (!first || !isVoiceNumberToken(first)) return 0;
  // Không ăn "ba" trong "ba rọi" / "ba chỉ" thành số lượng.
  if (
    index + 1 < words.length &&
    accentedLexicon.terms.has(`${first} ${words[index + 1]}`)
  ) {
    return 0;
  }
  // Đọc chuỗi số ghép (vd: "mười lăm", "hai mươi").
  let numEnd = index + 1;
  while (numEnd < words.length && isVoiceNumberToken(words[numEnd]!)) {
    // Dừng nếu số tiếp theo là đầu cụm "ba rọi" / "ba chỉ".
    if (
      numEnd + 1 < words.length &&
      accentedLexicon.terms.has(`${words[numEnd]} ${words[numEnd + 1]}`)
    ) {
      break;
    }
    numEnd += 1;
  }
  const unitLen = voiceUnitSize(words, numEnd);
  if (unitLen > 0) {
    // Không ăn đơn vị nếu đơn vị + từ kế tiếp là một tên món ghép trong từ điển
    // (vd: "1 trái thơm" -> chỉ ăn "1", giữ "trái thơm" để khớp Dứa).
    if (
      numEnd + unitLen < words.length &&
      accentedLexicon.terms.has(
        words.slice(numEnd, numEnd + unitLen + 1).join(" "),
      )
    ) {
      return numEnd - index;
    }
    let end = numEnd + unitLen;
    if (
      words[end] === "rưỡi" ||
      stripPantryAccents(words[end] ?? "") === "ruoi"
    ) {
      end += 1;
    }
    return end - index;
  }
  if (/^\d+(?:[.,/]\d+)?$/u.test(first)) return 1;
  return 0;
}

export function voiceModifierSize(words: string[], index: number): number {
  for (let size = Math.min(2, words.length - index); size > 0; size--) {
    const phrase = words.slice(index, index + size).join(" ");
    if (
      accentedLexicon.noise.has(phrase) ||
      voiceSpeechLexicon.modifiers.has(stripPantryAccents(phrase))
    ) {
      return size;
    }
  }
  return 0;
}

function isNonFoodCollocationAround(words: string[], index: number): boolean {
  if (index > 0) {
    const prevPair = `${words[index - 1]} ${words[index]}`;
    if (voiceSpeechLexicon.nonFoodCollocations.has(prevPair)) return true;
  }
  if (index + 1 < words.length) {
    const nextPair = `${words[index]} ${words[index + 1]}`;
    if (voiceSpeechLexicon.nonFoodCollocations.has(nextPair)) return true;
  }
  return false;
}

function hasShoppingCueBefore(words: string[], index: number): boolean {
  for (let back = 1; back <= 2 && index - back >= 0; back++) {
    const prev = stripPantryAccents(words[index - back]!);
    if (voiceSpeechLexicon.shoppingCues.has(prev)) return true;
  }
  return false;
}

export function matchVoiceTerm(
  words: string[],
  index: number,
  afterQuantity: boolean,
): { term: PantryTerm; size: number } | undefined {
  // 1. Ưu tiên khớp chính xác có dấu >= 2 từ (dài nhất trước).
  for (
    let size = Math.min(accentedLexicon.maxWords, words.length - index);
    size >= 2;
    size--
  ) {
    const phrase = words.slice(index, index + size).join(" ");
    // Tránh "cá hồi nãy" bị bắt thành "Cá hồi".
    if (phrase.endsWith(" hồi") && words[index + size] === "nãy") {
      continue;
    }
    const term = accentedLexicon.terms.get(phrase);
    if (term) return { term, size };
  }

  // 2. Fallback bỏ dấu cho cụm >= 2 từ (trước khi xét 1 từ để "hành tay" -> "Hành tây", "cá dieu hồng" -> "Cá điêu hồng").
  const firstWord = words[index] ?? "";
  if (!voiceSpeechLexicon.blockedPlainFirstWords.has(firstWord)) {
    for (
      let size = Math.min(plainLexicon.maxWords, words.length - index);
      size >= 2;
      size--
    ) {
      const rawPhrase = words.slice(index, index + size).join(" ");
      if (rawPhrase.endsWith(" hồi") && words[index + size] === "nãy") {
        continue;
      }
      const plainPhrase = stripPantryAccents(rawPhrase);
      const term = plainLexicon.terms.get(plainPhrase);
      if (term) return { term, size };
    }
  }

  // 3. Khớp chính xác có dấu 1 từ (có chặn cụm đồng âm đời thường & yêu cầu ngữ cảnh).
  if (index < words.length && voiceQuantitySize(words, index) === 0) {
    const word = words[index]!;
    const term = accentedLexicon.terms.get(word);
    if (term) {
      if (isNonFoodCollocationAround(words, index)) return undefined;
      if (
        voiceSpeechLexicon.contextRequiredSingleTerms.has(word) &&
        !afterQuantity &&
        !hasShoppingCueBefore(words, index)
      ) {
        return undefined;
      }
      return { term, size: 1 };
    }
  }

  // 4. Fallback bỏ dấu 1 từ CHỈ khi đứng ngay sau khung [số][đơn vị] (vd: "2 con ga", "2 bìa dau").
  if (afterQuantity && index < words.length) {
    const singlePlain = stripPantryAccents(words[index]!);
    if (isNonFoodCollocationAround(words, index)) return undefined;
    const term = plainLexicon.terms.get(singlePlain);
    if (term && !term.dry) return { term, size: 1 };
  }

  return undefined;
}
