import {
  normalizePantryName,
  pantryProducts,
  type PantryProduct,
} from "@trinhquocthinh/contracts";

export const numberWords = [
  "một",
  "hai",
  "ba",
  "bốn",
  "năm",
  "sáu",
  "bảy",
  "tám",
  "chín",
  "mười",
  "nửa",
  "rưỡi",
  "chục",
] as const;
export const unitWords = [
  "g",
  "gr",
  "gam",
  "cân",
  "kí",
  "ki lô",
  "kilo",
  "túi",
  "lốc",
  "kg",
  "ký",
  "ký rưỡi",
  "lạng",
  "gram",
  "bó",
  "mớ",
  "con",
  "quả",
  "trái",
  "củ",
  "miếng",
  "khay",
  "hộp",
  "bịch",
  "gói",
  "vỉ",
  "chai",
  "lít",
] as const;
export const descriptionWords = [
  "mua",
  "tươi",
  "ngon",
  "sạch",
  "non",
  "già",
  "to",
  "nhỏ",
  "ta",
  "công nghiệp",
  "khuyến mãi",
  "giảm giá",
  "phi lê",
  "rút xương",
  "làm sẵn",
] as const;
export const cookingWords = [
  "khô",
  "sấy",
  "rán",
  "chiên",
  "nướng",
  "luộc",
  "kho",
] as const;
export const generalWords = [
  "cá",
  "gà",
  "bò",
  "heo",
  "lợn",
  "vịt",
  "tôm",
  "mực",
  "cua",
  "nấm",
  "trứng",
  "sữa",
  "chả",
  "giò",
] as const;
export const broadSuggestions: Readonly<Record<string, readonly string[]>> = {
  thịt: ["Thịt heo", "Thịt bò", "Thịt gà"],
  thăn: ["Thăn heo", "Thăn bò"],
  cải: ["Cải xanh", "Cải ngọt", "Cải thìa", "Cải thảo"],
  đậu: ["Đậu phụ", "Đậu que", "Đậu bắp"],
  bí: ["Bí đỏ", "Bí xanh"],
  khoai: ["Khoai tây", "Khoai lang", "Khoai mỡ"],
  dưa: ["Dưa leo", "Dưa hấu"],
  hành: ["Hành lá", "Hành tím", "Hành tây"],
  "bạc hà": ["Dọc mùng", "Húng lủi"],
};
export const dryGoods = [
  "gạo",
  "nước mắm",
  "nước mắm cá cơm",
  "muối",
  "đường",
  "tiêu",
  "bột ngọt",
  "hạt nêm",
  "dầu ăn",
  "nước tương",
  "xì dầu",
  "giấm",
  "mật ong",
  "me",
  "mắm ruốc",
  "mắm tép",
  "hoa hồi",
  "mộc nhĩ",
  "miến",
  "mì gói",
  "mì tôm",
  "bún khô",
  "cá hộp",
  "bia",
  "nước ngọt",
] as const;
export const conjunctions = ["và", "với", "rồi", "thêm"] as const;

export function stripPantryAccents(text: string): string {
  return normalizePantryName(text)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/gu, "d");
}

export interface PantryTerm {
  products: PantryProduct[];
  dry: boolean;
  general: boolean;
}

export function createPantryLexicon(fold: (text: string) => string) {
  const terms = new Map<string, PantryTerm>();
  const generalNames = new Set<string>(
    [...generalWords, ...Object.keys(broadSuggestions)].map(fold),
  );
  function add(name: string, products: readonly PantryProduct[], dry = false) {
    const key = fold(name);
    const term = terms.get(key) ?? {
      products: [],
      dry: false,
      general: generalNames.has(key),
    };
    term.products = [
      ...new Map(
        [...term.products, ...products].map((p) => [p.code, p]),
      ).values(),
    ];
    term.dry ||= dry;
    terms.set(key, term);
  }
  for (const product of pantryProducts)
    for (const name of [product.name, ...product.aliases]) add(name, [product]);
  for (const [name, suggestions] of Object.entries(broadSuggestions)) {
    add(
      name,
      suggestions.map((suggestion) => {
        const product = pantryProducts.find((p) => p.name === suggestion);
        if (!product) throw new Error("Thiếu món trong danh mục gợi ý");
        return product;
      }),
    );
  }
  for (const name of dryGoods) add(name, [], true);
  return {
    terms,
    maxWords: Math.max(
      ...[...terms.keys()].map((key) => key.split(" ").length),
    ),
    noise: new Set(
      [...numberWords, ...unitWords, ...descriptionWords].map(fold),
    ),
    numbers: new Set(numberWords.map(fold)),
    units: new Set(unitWords.map(fold)),
    conjunctions: new Set([...conjunctions, ...conjunctions.map(fold)]),
    cooking: new Set(cookingWords.map(fold)),
  };
}
