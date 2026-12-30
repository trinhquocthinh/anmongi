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
  FISH: ["fish", "ca ", "ca_", "tom", "shrimp", "muc", "squid", "hai san"],
  PORK: ["pork", "heo", "ba roi", "suon", "thit kho", "thit rang", "thit bam"],
  CHICKEN: ["chicken", "ga ", "ga_", "vit", "duck"],
  BEEF: ["beef", "bo ", "bo_"],
  EGG_TOFU: ["egg", "trung", "tofu", "dau hu", "dau phu"],
  VEG: [
    "veg",
    "greens",
    "rau",
    "cai",
    "bi ",
    "bi_",
    "bau",
    "muop",
    "canh",
    "nam",
    "kho qua",
    "ca chua",
    "bong cai",
  ],
};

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
  const text = `${normalizeVietnameseText(`${id} ${name}`)} `;
  if (MARKET_GROUP_KEYWORDS.FISH.some((kw) => text.includes(kw))) return "🐟";
  if (MARKET_GROUP_KEYWORDS.CHICKEN.some((kw) => text.includes(kw)))
    return "🍗";
  if (MARKET_GROUP_KEYWORDS.BEEF.some((kw) => text.includes(kw))) return "🥩";
  if (MARKET_GROUP_KEYWORDS.PORK.some((kw) => text.includes(kw))) return "🥩";
  if (text.includes("egg") || text.includes("trung")) return "🥚";
  if (text.includes("tofu") || text.includes("dau ")) return "🧈";
  if (MARKET_GROUP_KEYWORDS.VEG.some((kw) => text.includes(kw))) return "🥬";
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
  const haystack = `${normalizeVietnameseText(
    [dish.name, ...dish.mainIngredientIds, ...names].join(" "),
  )} `;
  return MARKET_GROUP_KEYWORDS[group].some((kw) => haystack.includes(kw));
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
