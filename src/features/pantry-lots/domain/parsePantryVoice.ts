import { normalizePantryName } from "@trinhquocthinh/contracts";
import {
  voiceSpeechLexicon,
  stripVoicePricesAndLoanClauses,
} from "./pantrySpeechLexicon";
import { stripPantryAccents, type PantryTerm } from "./pantryVocabulary";
import {
  accentedLexicon,
  toItem,
  tokenizeWords,
  type ParsedPantryItem,
} from "./pantryParserShared";
import {
  voiceQuantitySize,
  voiceModifierSize,
  matchVoiceTerm,
} from "./pantryVoiceTerms";
const voiceHardClauseSeparators = /[\n;?!]+|(?<!\d)\.(?!\d)/u;
interface VoiceClauseState {
  items: ParsedPantryItem[];
  index: number;
  afterQuantity: boolean;
  dishHeadPrefix: string | null;
  negating: boolean;
}
function consumeClauseControl(
  words: string[],
  state: VoiceClauseState,
): boolean {
  // 1. Tự sửa lời giữa câu ("à không", "nhầm", "ý lộn") -> bỏ món vừa thêm ngay trước đó.
  const repairLen = voiceSelfRepairLength(words, state.index);
  if (repairLen > 0) {
    if (state.items.length > 0) state.items.pop();
    state.index += repairLen;
    state.afterQuantity = false;
    state.dishHeadPrefix = null;
    state.negating = false;
    return true;
  }

  // 2. Bật cờ phủ định / hết hàng / tủ còn sẵn.
  const negLen = voiceNegationLength(words, state.index);
  if (negLen > 0) {
    state.negating = true;
    state.index += negLen;
    state.afterQuantity = false;
    state.dishHeadPrefix = null;
    return true;
  }

  // 3. Từ chuyển vế tích cực ("mà", "nhưng", "nên", "chỉ", "rồi") -> tắt cờ phủ định.
  if (
    state.negating &&
    voiceSpeechLexicon.contrastiveBreakers.has(
      stripPantryAccents(words[state.index]!),
    )
  ) {
    state.negating = false;
    state.index += 1;
    state.afterQuantity = false;
    state.dishHeadPrefix = null;
    return true;
  }

  return false;
}
function voiceNegationLength(words: string[], index: number): number {
  if (index + 1 < words.length) {
    const two = stripPantryAccents(`${words[index]} ${words[index + 1]}`);
    if (voiceSpeechLexicon.negationPhrases.has(two)) return 2;
  }
  // "hết <món> rồi" ở ngoài chợ (vd: "ngoài chợ hết cá lóc rồi").
  if (words[index] === "hết" && index + 1 < words.length) {
    const nextMatch = matchVoiceTerm(words, index + 1, false);
    if (nextMatch) return 1;
  }
  return 0;
}

function voiceSelfRepairLength(words: string[], index: number): number {
  if (index + 1 < words.length) {
    const two = stripPantryAccents(`${words[index]} ${words[index + 1]}`);
    if (voiceSpeechLexicon.selfRepairPhrases.has(two)) return 2;
  }
  const one = stripPantryAccents(words[index] ?? "");
  if (voiceSpeechLexicon.selfRepairPhrases.has(one)) return 1;
  return 0;
}

function isVoiceChatterWord(word: string): boolean {
  return voiceSpeechLexicon.chatter.has(stripPantryAccents(word));
}

function readVoiceTerm(
  words: string[],
  index: number,
  match: { term: PantryTerm; size: number },
  dishHeadPrefix: string | null,
): { item: ParsedPantryItem; end: number } {
  const matchedWords = words.slice(index, index + match.size);
  const label = dishHeadPrefix
    ? [dishHeadPrefix, ...matchedWords]
    : [...matchedWords];
  let end = index + match.size;
  let unknown = dishHeadPrefix !== null;

  const nextWord = words[end];
  // Chỉ ghép từ chế biến dạng đồ bán sẵn ("gà rán", "tôm khô", "vịt quay").
  if (nextWord && voiceSpeechLexicon.retailCooked.has(nextWord)) {
    label.push(words[end++]!);
    unknown = true;
    return { item: toItem(match.term, label, unknown), end };
  }

  // Với tên chung 1 từ (cá, gà, trứng...), cho phép tối đa 1 từ loài/kiểu (vd: "cá trắm", "nấm mối"),
  // dừng ngay khi gặp từ đệm, đại từ, số lượng, tính từ chợ, phủ định hay món khác.
  if (
    match.term.general &&
    match.size === 1 &&
    !unknown &&
    end < words.length
  ) {
    const w = words[end]!;
    const plainW = stripPantryAccents(w);
    const isStop =
      voiceSpeechLexicon.clauseBreakers.has(plainW) ||
      isVoiceChatterWord(w) ||
      voiceNegationLength(words, end) > 0 ||
      voiceSelfRepairLength(words, end) > 0 ||
      voiceQuantitySize(words, end) > 0 ||
      voiceModifierSize(words, end) > 0 ||
      accentedLexicon.cooking.has(w) ||
      Boolean(matchVoiceTerm(words, end, false));
    if (!isStop) {
      label.push(words[end++]!);
      unknown = true;
    }
  }

  // Nếu khớp product duy nhất và không phải món lạ, dùng tên chuẩn của product cho sạch dấu STT.
  if (!unknown && !match.term.dry && match.term.products.length === 1) {
    const product = match.term.products[0]!;
    return {
      item: { kind: "MATCHED", label: product.name, product },
      end,
    };
  }
  return { item: toItem(match.term, label, unknown), end };
}

function dedupeVoiceItems(items: ParsedPantryItem[]): ParsedPantryItem[] {
  const seen = new Set<string>();
  const output: ParsedPantryItem[] = [];
  for (const item of items) {
    const key =
      item.kind === "MATCHED"
        ? `M:${item.product.code}`
        : `${item.kind}:${stripPantryAccents(item.label)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(item);
  }
  return output;
}

function parseVoiceClause(clause: string): ParsedPantryItem[] {
  const words = tokenizeWords(normalizePantryName(clause));
  if (!words.some((word) => /\p{L}/u.test(word))) return [];

  const state: VoiceClauseState = {
    items: [],
    index: 0,
    afterQuantity: false,
    dishHeadPrefix: null,
    negating: false,
  };
  while (state.index < words.length) {
    const currentWord = words[state.index]!;

    if (consumeClauseControl(words, state)) continue;
    // 4. Khung [số][đơn vị] ("5 kg", "6 con", "một cân rưỡi", "sáu vĩ") -> ranh giới bắt đầu món mới.
    const qtyLen = voiceQuantitySize(words, state.index);
    if (qtyLen > 0) {
      state.index += qtyLen;
      state.afterQuantity = true;
      state.dishHeadPrefix = null;
      continue;
    }

    // 5. Tiền tố đầu món ăn có dấu chuẩn ("cháo" + "gà", "phở" + "bò").
    if (
      voiceSpeechLexicon.accentedDishHeads.has(currentWord) &&
      state.index + 1 < words.length &&
      matchVoiceTerm(words, state.index + 1, false)
    ) {
      state.dishHeadPrefix = currentWord;
      state.index += 1;
      state.afterQuantity = false;
      continue;
    }

    // 6. Khớp từ điển thực phẩm.
    const match = matchVoiceTerm(words, state.index, state.afterQuantity);
    if (match) {
      const result = readVoiceTerm(
        words,
        state.index,
        match,
        state.dishHeadPrefix,
      );
      if (!state.negating) {
        state.items.push(result.item);
      }
      state.index = result.end;
      state.afterQuantity = false;
      state.dishHeadPrefix = null;
      continue;
    }

    // 7. Tính từ chợ / từ đệm -> bỏ qua.
    const modLen = voiceModifierSize(words, state.index);
    if (modLen > 0) {
      state.index += modLen;
      state.afterQuantity = false;
      state.dishHeadPrefix = null;
      continue;
    }

    state.index += 1;
    state.afterQuantity = false;
    state.dishHeadPrefix = null;
  }

  return state.items;
}

export function parseVoiceText(text: string): ParsedPantryItem[] {
  const cleaned = stripVoicePricesAndLoanClauses(
    text.normalize("NFC").toLocaleLowerCase("vi"),
  );
  const clauses = cleaned.split(voiceHardClauseSeparators);
  const allItems = clauses.flatMap((clause) => parseVoiceClause(clause));
  return dedupeVoiceItems(allItems);
}
