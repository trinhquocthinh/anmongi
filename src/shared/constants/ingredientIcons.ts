import type { ShelfLifeCategoryCode } from "@trinhquocthinh/contracts";

const KNOWN_INGREDIENT_IDS: ReadonlySet<string> = new Set([
  "ing_fish",
  "ing_pork_belly",
  "ing_egg",
  "ing_pork",
  "ing_pork_ribs",
  "ing_chicken",
  "ing_tofu",
  "ing_beef",
  "ing_shrimp",
  "ing_pork_minced",
  "ing_squid",
  "ing_clam_meat",
  "ing_scad",
  "ing_young_jackfruit",
  "ing_snakehead",
  "ing_bitter_melon",
  "ing_pangasius",
  "ing_small_shrimp",
  "ing_duck",
  "ing_perch",
  "ing_mushroom",
  "ing_anchovy",
  "ing_goby",
  "ing_fish_sauce",
  "ing_sugar",
  "ing_pepper",
  "ing_chili",
  "ing_shallot",
  "ing_coconut_water",
  "ing_lime_leaf",
  "ing_ginger",
  "ing_salt",
  "ing_scallion",
  "ing_soy_sauce",
  "ing_tomato",
  "ing_oil",
  "ing_celery",
  "ing_garlic",
  "ing_lolot_leaf",
  "ing_wood_ear",
  "ing_glass_noodle",
  "ing_carrot",
  "ing_lemongrass",
  "ing_star_anise",
  "ing_onion",
  "ing_pineapple",
  "ing_vinegar",
  "ing_galangal",
  "ing_turmeric",
  "ing_shrimp_paste",
  "ing_culantro",
  "ing_starfruit",
  "ing_honey",
  "ing_fermented_shrimp",
  "ing_taro_stem",
  "ing_tamarind",
  "ing_sweet_leaf",
  "ing_winter_melon",
  "ing_bottle_gourd",
  "ing_mustard_green",
  "ing_malabar_spinach",
  "ing_luffa",
  "ing_purple_yam",
  "ing_rice_paddy_herb",
  "ing_water_spinach",
  "ing_sweet_potato_leaf",
  "ing_cabbage",
  "ing_okra",
  "ing_chayote",
  "ing_bok_choy",
  "ing_cucumber",
  "ing_mint_leaf",
  "ing_cilantro",
]);

const INGREDIENT_ICON_ALIASES: Readonly<Record<string, string>> = {
  ing_greens: "ing_bok_choy",
};

const LABEL_TO_ICON_ID: ReadonlyArray<readonly [string, string]> = [
  ["ba chỉ", "ing_pork_belly"],
  ["ba rọi", "ing_pork_belly"],
  ["sườn", "ing_pork_ribs"],
  ["heo băm", "ing_pork_minced"],
  ["thịt băm", "ing_pork_minced"],
  ["cá lóc", "ing_snakehead"],
  ["cá nục", "ing_scad"],
  ["cá hú", "ing_pangasius"],
  ["cá rô", "ing_perch"],
  ["cá cơm", "ing_anchovy"],
  ["cá bống", "ing_goby"],
  ["đậu hũ", "ing_tofu"],
  ["đậu phụ", "ing_tofu"],
  ["cà chua", "ing_tomato"],
  ["cà rốt", "ing_carrot"],
  ["hành lá", "ing_scallion"],
  ["hành tím", "ing_shallot"],
  ["hành tây", "ing_onion"],
  ["trứng", "ing_egg"],
  ["thịt bò", "ing_beef"],
  ["thịt gà", "ing_chicken"],
  ["ức gà", "ing_chicken"],
  ["thịt vịt", "ing_duck"],
  ["tôm", "ing_shrimp"],
  ["mực", "ing_squid"],
  ["nấm", "ing_mushroom"],
  ["cải thìa", "ing_bok_choy"],
  ["bắp cải", "ing_cabbage"],
  ["rau muống", "ing_water_spinach"],
  ["dưa leo", "ing_cucumber"],
  ["khổ qua", "ing_bitter_melon"],
];

const CATEGORY_FALLBACK_ICONS: Readonly<Record<ShelfLifeCategoryCode, string>> =
  {
    RAW_MEAT_SEAFOOD: "cat_raw_meat_seafood",
    FROZEN_PORTION: "cat_frozen_portion",
    LEAFY_VEG_TOFU: "cat_leafy_veg_tofu",
    HARDY_VEG_FRUIT: "cat_hardy_veg_fruit",
    EGGS_DAIRY_CHILLED: "cat_eggs_dairy_chilled",
    FRESH_HERB_CONDIMENT: "cat_fresh_herb_condiment",
  };

function matchLabelIcon(label: string | null | undefined): string | null {
  if (!label) return null;
  const lower = label.trim().toLowerCase();
  for (const [needle, iconId] of LABEL_TO_ICON_ID) {
    if (lower.includes(needle)) return iconId;
  }
  return null;
}

export function getIngredientIconSrc(
  ingredientId: string | null | undefined,
  categoryCode?: ShelfLifeCategoryCode | null,
  label?: string | null,
): string {
  const specificByLabel = matchLabelIcon(label);
  if (
    specificByLabel &&
    (!ingredientId ||
      ingredientId === "ing_pork" ||
      ingredientId === "ing_fish")
  ) {
    return `/ingredient-icons/${specificByLabel}.webp`;
  }
  if (ingredientId) {
    const resolved = INGREDIENT_ICON_ALIASES[ingredientId] ?? ingredientId;
    if (KNOWN_INGREDIENT_IDS.has(resolved)) {
      return `/ingredient-icons/${resolved}.webp`;
    }
  }
  if (specificByLabel) {
    return `/ingredient-icons/${specificByLabel}.webp`;
  }
  if (categoryCode) {
    return `/ingredient-icons/${CATEGORY_FALLBACK_ICONS[categoryCode]}.webp`;
  }
  return "/ingredient-icons/cat_pantry_default.webp";
}
