import type { ShelfLifeCategoryCode } from "@trinhquocthinh/contracts";
import { LABEL_TO_ICON_ID } from "./ingredientIconLabels";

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
  "prd_pork_shoulder",
  "prd_pork_loin",
  "prd_pork_leg",
  "prd_pork_hock",
  "prd_beef_loin",
  "prd_beef_shank",
  "prd_beef_brisket",
  "prd_beef_minced",
  "prd_chicken_thigh",
  "prd_chicken_wing",
  "prd_chicken_breast",
  "prd_chicken_feet",
  "prd_liver",
  "prd_heart",
  "prd_offal",
  "prd_clam",
  "prd_crab",
  "prd_frozen_shrimp",
  "prd_basa",
  "prd_red_tilapia",
  "prd_tilapia",
  "prd_mackerel",
  "prd_salmon",
  "prd_duck_egg",
  "prd_quail_egg",
  "prd_fish_cake",
  "prd_fish_ball",
  "prd_frozen_dumpling",
  "prd_frozen_spring_roll",
  "prd_frozen_fries",
  "prd_milk",
  "prd_yogurt",
  "prd_cheese",
  "prd_pork_roll",
  "prd_sausage",
  "prd_perilla",
  "prd_enoki",
  "prd_king_oyster",
  "prd_straw_mushroom",
  "prd_oyster_mushroom",
  "prd_choy_sum",
  "prd_lettuce",
  "prd_bean_sprout",
  "prd_green_bean",
  "prd_napa",
  "prd_eggplant",
  "prd_broccoli",
  "prd_corn",
  "prd_radish",
  "prd_potato",
  "prd_sweet_potato",
  "prd_pumpkin",
  "prd_banana",
  "prd_mango",
  "prd_avocado",
  "prd_papaya",
  "prd_orange",
  "prd_apple",
  "prd_grape",
  "prd_dragon_fruit",
  "prd_watermelon",
]);

const INGREDIENT_ICON_ALIASES: Readonly<Record<string, string>> = {
  ing_greens: "ing_bok_choy",
};

const CATEGORY_FALLBACK_ICONS: Readonly<Record<ShelfLifeCategoryCode, string>> =
  {
    RAW_MEAT_SEAFOOD: "cat_raw_meat_seafood",
    FROZEN_PORTION: "cat_frozen_portion",
    LEAFY_VEG_TOFU: "cat_leafy_veg_tofu",
    HARDY_VEG_FRUIT: "cat_hardy_veg_fruit",
    EGGS_DAIRY_CHILLED: "cat_eggs_dairy_chilled",
    FRESH_HERB_CONDIMENT: "cat_fresh_herb_condiment",
  };

export interface IngredientIconOptions {
  productCode?: string | null | undefined;
  spoiled?: boolean | undefined;
}

function matchLabelIcon(label: string | null | undefined): string | null {
  if (!label) return null;
  const lower = label.trim().toLowerCase();
  for (const [needle, iconId] of LABEL_TO_ICON_ID) {
    if (lower.includes(needle)) return iconId;
  }
  return null;
}

function resolveIconId(
  ingredientId: string | null | undefined,
  categoryCode?: ShelfLifeCategoryCode | null,
  label?: string | null,
  productCode?: string | null,
): string {
  if (productCode && KNOWN_INGREDIENT_IDS.has(productCode)) {
    return productCode;
  }
  const specificByLabel = matchLabelIcon(label);
  if (specificByLabel) return specificByLabel;
  if (ingredientId) {
    const resolved = INGREDIENT_ICON_ALIASES[ingredientId] ?? ingredientId;
    if (KNOWN_INGREDIENT_IDS.has(resolved)) return resolved;
  }
  if (categoryCode) return CATEGORY_FALLBACK_ICONS[categoryCode];
  return "cat_pantry_default";
}

export function getIngredientIconSrc(
  ingredientId: string | null | undefined,
  categoryCode?: ShelfLifeCategoryCode | null,
  label?: string | null,
  options?: IngredientIconOptions,
): string {
  const iconId = resolveIconId(
    ingredientId,
    categoryCode,
    label,
    options?.productCode,
  );
  if (options?.spoiled) {
    return `/ingredient-icons/spoiled/${iconId}.webp`;
  }
  return `/ingredient-icons/${iconId}.webp`;
}
