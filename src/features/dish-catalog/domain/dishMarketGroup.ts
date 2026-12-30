import type {
  CookMethod,
  DishDto,
  IngredientDto,
} from "@trinhquocthinh/contracts";
import { COOK_METHOD_OPTIONS } from "../../../shared/constants/dishLabels";

export type DishMarketGroup =
  "FISH" | "PORK" | "CHICKEN" | "BEEF" | "EGG_TOFU" | "VEG";

export const DISH_MARKET_GROUP_OPTIONS: ReadonlyArray<{
  readonly value: DishMarketGroup;
  readonly label: string;
}> = [
  { value: "FISH", label: "Cá" },
  { value: "PORK", label: "Heo" },
  { value: "CHICKEN", label: "Gà" },
  { value: "BEEF", label: "Bò" },
  { value: "EGG_TOFU", label: "Trứng–Đậu" },
  { value: "VEG", label: "Rau–Củ" },
];

const MARKET_GROUP_KEYWORDS: Record<DishMarketGroup, readonly string[]> = {
  FISH: ["fish", "shrimp", "squid", "cá", "tôm", "mực", "hải sản"],
  PORK: [
    "pork",
    "heo",
    "lợn",
    "ba rọi",
    "ba chỉ",
    "sườn",
    "thịt kho",
    "thịt rang",
    "thịt băm",
    "thịt bằm",
  ],
  CHICKEN: ["chicken", "duck", "gà", "vịt"],
  BEEF: ["beef", "bò"],
  EGG_TOFU: ["egg", "tofu", "trứng", "đậu hũ", "đậu hủ", "đậu phụ"],
  VEG: [
    "veg",
    "greens",
    "rau",
    "cải",
    "bí",
    "bầu",
    "mướp",
    "canh",
    "nấm",
    "khổ qua",
    "cà chua",
    "cà rốt",
    "bông cải",
  ],
};

const EGG_ICON_KEYWORDS: readonly string[] = ["egg", "trứng"];
const TOFU_ICON_KEYWORDS: readonly string[] = [
  "tofu",
  "đậu hũ",
  "đậu hủ",
  "đậu phụ",
];

function tokenizeWithDiacritics(text: string): string {
  const tokens = text
    .normalize("NFC")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return ` ${tokens.join(" ")} `;
}

function hasKeyword(paddedText: string, keywords: readonly string[]): boolean {
  return keywords.some((kw) => paddedText.includes(` ${kw} `));
}

const COOK_METHOD_ORDER: ReadonlyArray<CookMethod> = COOK_METHOD_OPTIONS.map(
  (opt) => opt.value,
);

const COOK_METHOD_LABEL_MAP = new Map<CookMethod, string>(
  COOK_METHOD_OPTIONS.map((opt) => [opt.value, opt.label]),
);

export function normalizeVietnameseText(text: string): string {
  return text
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

export function buildIngredientNameMap(
  ingredients: readonly IngredientDto[],
): ReadonlyMap<string, string> {
  return new Map(ingredients.map((item) => [item.id, item.name]));
}

export function resolveIngredientNames(
  ingredientIds: readonly string[],
  ingredientNames: ReadonlyMap<string, string>,
): string[] {
  const result: string[] = [];
  for (const id of ingredientIds) {
    const name = ingredientNames.get(id);
    if (name && !result.includes(name)) result.push(name);
  }
  return result;
}

function getIngredientIcon(id: string, name: string): string {
  const text = tokenizeWithDiacritics(`${id} ${name}`);
  if (hasKeyword(text, MARKET_GROUP_KEYWORDS.FISH)) return "🐟";
  if (hasKeyword(text, MARKET_GROUP_KEYWORDS.CHICKEN)) return "🍗";
  if (hasKeyword(text, MARKET_GROUP_KEYWORDS.BEEF)) return "🥩";
  if (hasKeyword(text, MARKET_GROUP_KEYWORDS.PORK)) return "🥩";
  if (hasKeyword(text, EGG_ICON_KEYWORDS)) return "🥚";
  if (hasKeyword(text, TOFU_ICON_KEYWORDS)) return "🧈";
  if (hasKeyword(text, MARKET_GROUP_KEYWORDS.VEG)) return "🥬";
  return "🥘";
}

export interface IngredientEntry {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
}

export function resolveIngredientEntries(
  ingredientIds: readonly string[],
  ingredientNames: ReadonlyMap<string, string>,
): IngredientEntry[] {
  const seen = new Set<string>();
  const result: IngredientEntry[] = [];
  for (const id of ingredientIds) {
    const name = ingredientNames.get(id);
    if (!name || seen.has(id)) continue;
    seen.add(id);
    result.push({ id, name, icon: getIngredientIcon(id, name) });
  }
  return result;
}

export function matchesMarketGroup(
  dish: DishDto,
  group: DishMarketGroup,
  ingredientNames: ReadonlyMap<string, string>,
): boolean {
  const names = resolveIngredientNames(dish.mainIngredientIds, ingredientNames);
  const haystack = tokenizeWithDiacritics(
    [dish.name, ...dish.mainIngredientIds, ...names].join(" "),
  );
  return hasKeyword(haystack, MARKET_GROUP_KEYWORDS[group]);
}

export type CatalogDisplayItem =
  | {
      readonly kind: "header";
      readonly key: string;
      readonly label: string;
      readonly count: number;
      readonly tone: "favorite" | "method";
    }
  | {
      readonly kind: "dish";
      readonly dish: DishDto;
      readonly inMethodGroup: boolean;
      readonly inFavoriteGroup: boolean;
    };

function appendMethodGroups(
  items: CatalogDisplayItem[],
  others: readonly DishDto[],
  collapsedGroups: ReadonlySet<string>,
): void {
  const byMethod = new Map<string, DishDto[]>();
  for (const dish of others) {
    const key = dish.cookMethod ?? "OTHER";
    const bucket = byMethod.get(key) ?? [];
    bucket.push(dish);
    byMethod.set(key, bucket);
  }
  const orderedKeys: string[] = [...COOK_METHOD_ORDER, "OTHER"];
  for (const method of orderedKeys) {
    const bucket = byMethod.get(method);
    if (!bucket || bucket.length === 0) continue;
    const key = `hdr-method-${method}`;
    const label =
      method === "OTHER"
        ? "Món khác"
        : (COOK_METHOD_LABEL_MAP.get(method as CookMethod) ?? method);
    items.push({
      kind: "header",
      key,
      label,
      count: bucket.length,
      tone: "method",
    });
    if (collapsedGroups.has(key)) continue;
    for (const dish of bucket) {
      items.push({
        kind: "dish",
        dish,
        inMethodGroup: true,
        inFavoriteGroup: false,
      });
    }
  }
}

export function buildCatalogDisplayItems(
  dishes: readonly DishDto[],
  grouped: boolean,
  collapsedGroups: ReadonlySet<string> = new Set(),
): CatalogDisplayItem[] {
  const favorites = dishes.filter((dish) => dish.isFavorite);
  const others = dishes.filter((dish) => !dish.isFavorite);
  if (!grouped) {
    return [...favorites, ...others].map((dish) => ({
      kind: "dish",
      dish,
      inMethodGroup: false,
      inFavoriteGroup: false,
    }));
  }

  const items: CatalogDisplayItem[] = [];
  if (favorites.length > 0) {
    const favKey = "hdr-favorites";
    items.push({
      kind: "header",
      key: favKey,
      label: "Món ruột của nhà",
      count: favorites.length,
      tone: "favorite",
    });
    if (!collapsedGroups.has(favKey)) {
      for (const dish of favorites) {
        items.push({
          kind: "dish",
          dish,
          inMethodGroup: false,
          inFavoriteGroup: true,
        });
      }
    }
  }
  appendMethodGroups(items, others, collapsedGroups);
  return items;
}
