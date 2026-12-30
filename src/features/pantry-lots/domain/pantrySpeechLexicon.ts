import { normalizePantryName } from "@trinhquocthinh/contracts";
import { stripPantryAccents } from "./pantryVocabulary";

const U_START = "(?<![\\p{L}\\p{N}])";
const U_END = "(?![\\p{L}\\p{N}])";

const VOICE_UNITS_PATTERN =
  "(?:kg|ký|kí|cân|lạng|gam|gram|gr|g|con|quả|trái|bó|mớ|củ|hộp|gói|vỉ|vĩ|chai|lít|túi|bịch|khay|miếng|cây|nải|chùm|bìa|bọc|cặp|hũ|lon|lát|khoanh|nhánh|bẹ)";

/**
 * Regex loại bỏ giá tiền có số dùng biên Unicode (không dùng \b ASCII vốn cắt nhầm "2 ký" -> "ý").
 * Chỉ nhận số phụ sau "triệu" nếu số đó không đứng trước đơn vị thực phẩm.
 */
const NUMERIC_PRICE_RE = new RegExp(
  `${U_START}\\d+(?:[.,]\\d+)*(?:\\s*(?:vnđ|vnd|đồng|đ|k|ngàn|nghìn|xị|cành)${U_END}|\\s*triệu${U_END}(?:\\s+\\d+${U_END}(?!\\s*${VOICE_UNITS_PATTERN}${U_END}))?)`,
  "giu",
);

const SPOKEN_NUMBER_PART =
  "(?:một|hai|ba|bốn|tư|năm|lăm|sáu|bảy|tám|chín|mười|mươi|trăm|lẻ|linh|rưỡi|\\d+(?:[.,]\\d+)*)";

const SPOKEN_PRICE_RE = new RegExp(
  `${U_START}(?:hết|tốn|giá|mượn|trả|đưa|gửi|vay|tiêu)\\s+${SPOKEN_NUMBER_PART}(?:\\s+${SPOKEN_NUMBER_PART})*\\s*(?:ngàn|nghìn|trăm|triệu|đồng|vnđ|vnd|k|đ)${U_END}(?:\\s+(?:đồng|đ|rưỡi)${U_END})?`,
  "giu",
);

/**
 * Cắt đúng mệnh đề cho mượn + khoản tiền/đối tượng đi kèm, KHÔNG dùng [^,;\n]*
 * để không nuốt phần câu mua thêm món đứng phía sau.
 */
const LOAN_CLAUSE_RE = new RegExp(
  `${U_START}(?:cho|đưa|trả|gửi)\\s+(?:bà|ông|cô|chú|bác|anh|chị|em|bạn|người)(?:\\s+[\\p{L}\\d]+){0,3}\\s+(?:mượn|vay|giữ|xài)${U_END}(?:\\s+(?:tiền|tạm|đỡ)${U_END})?(?:\\s+\\d+(?:[.,]\\d+)*\\s*(?:vnđ|vnd|đồng|đ|k|ngàn|nghìn|triệu|xị|cành)?${U_END})?`,
  "giu",
);

export function stripVoicePricesAndLoanClauses(text: string): string {
  return text
    .replace(LOAN_CLAUSE_RE, " ")
    .replace(SPOKEN_PRICE_RE, " ")
    .replace(NUMERIC_PRICE_RE, " ");
}

import {
  rawExtraVoiceUnits,
  rawExtraSpokenNumbers,
  rawModifiers,
  rawChatterWords,
} from "./pantrySpeechFillers";
import {
  rawAccentedDishHeads,
  rawRetailCookedWords,
  rawNegationPhrases,
  rawSelfRepairPhrases,
  rawContrastiveBreakers,
  rawClauseBreakers,
  rawShoppingCues,
  rawContextRequiredSingleTerms,
  rawNonFoodCollocations,
  rawBlockedPlainFirstWords,
} from "./pantrySpeechFoodContext";
export const voiceSpeechLexicon = {
  extraUnits: new Set(rawExtraVoiceUnits.map(stripPantryAccents)),
  extraSpokenNumbers: new Set(rawExtraSpokenNumbers.map(normalizePantryName)),
  modifiers: new Set(rawModifiers.map(stripPantryAccents)),
  chatter: new Set(rawChatterWords.map(stripPantryAccents)),
  accentedDishHeads: new Set(rawAccentedDishHeads.map(normalizePantryName)),
  retailCooked: new Set(rawRetailCookedWords.map(normalizePantryName)),
  negationPhrases: new Set(rawNegationPhrases.map(stripPantryAccents)),
  selfRepairPhrases: new Set(rawSelfRepairPhrases.map(stripPantryAccents)),
  contrastiveBreakers: new Set(rawContrastiveBreakers.map(stripPantryAccents)),
  clauseBreakers: new Set(rawClauseBreakers.map(stripPantryAccents)),
  shoppingCues: new Set(rawShoppingCues.map(stripPantryAccents)),
  contextRequiredSingleTerms: new Set(
    rawContextRequiredSingleTerms.map(normalizePantryName),
  ),
  nonFoodCollocations: new Set(rawNonFoodCollocations.map(normalizePantryName)),
  blockedPlainFirstWords: new Set(
    rawBlockedPlainFirstWords.map(normalizePantryName),
  ),
};
