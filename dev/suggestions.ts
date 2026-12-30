import { parse } from "./errors";
import * as c from "@trinhquocthinh/contracts";
import { makeSuggestion } from "../e2e/apiBaseFixtures";
import { makeSuggestions } from "../e2e/apiFixtures";
import { findPlanned } from "./queue";
import { dishList, openLots, type MockState } from "./state";

const marketIngredients: Record<string, string[]> = {
  FISH: ["ing_fish"],
  PORK: ["ing_pork"],
  CHICKEN: ["ing_chicken"],
  BEEF: ["ing_beef"],
  EGG_TOFU: ["ing_tofu", "ing_tomato"],
  VEG: ["ing_greens", "ing_tomato"],
};

function suggestionDetails(state: MockState, dish: c.DishDto) {
  const lots = openLots(state);
  const available = new Set(lots.map((lot) => lot.ingredientId));
  const useSoon = new Set(
    lots
      .filter((lot) => ["USE_SOON", "REVIEW"].includes(lot.derivedStatus))
      .map((lot) => lot.ingredientId),
  );
  const ready = new Set(
    lots
      .filter((lot) => ["STORED", "USE_SOON"].includes(lot.derivedStatus))
      .map((lot) => lot.ingredientId),
  );
  const labels = new Map(
    state.catalog.ingredients.map(({ id, name }) => [id, name]),
  );
  const label = (id: string) => labels.get(id) ?? id;
  const reasons = pantryReasons(dish, available, useSoon, label);
  if (state.cookedDates[dish.id]) {
    reasons.push({ code: "COOKED_RECENTLY", text: "0 ngày trước vừa nấu" });
  } else if (dish.isFavorite) {
    reasons.push({ code: "NOT_COOKED_RECENTLY", text: "Món ruột của nhà" });
  }
  if (!reasons.length) {
    reasons.push({
      code: "REGIONAL_DEFAULT",
      text: "Món cơm nhà hợp khẩu vị vùng miền",
    });
  }
  const ingredientIds = new Set([
    ...dish.mainIngredientIds,
    ...dish.subIngredientIds,
  ]);
  return {
    reasons,
    missingIngredientsToBuy: [...ingredientIds]
      .filter((id) => !ready.has(id))
      .map((ingredientId) => ({ ingredientId, label: label(ingredientId) })),
  };
}

function pantryReasons(
  dish: c.DishDto,
  available: ReadonlySet<string | null>,
  useSoon: ReadonlySet<string | null>,
  label: (id: string) => string,
): c.SuggestionItemDto["reasons"] {
  const name = (id: string) => {
    const value = label(id);
    return value.charAt(0).toLowerCase() + value.slice(1);
  };
  const soonReason = (id: string) => ({
    code: "PANTRY_USE_SOON",
    text: `Tủ còn ${name(id)} sắp cần dùng`,
  });
  return [
    ...dish.mainIngredientIds
      .filter((id) => useSoon.has(id))
      .slice(0, 2)
      .map(soonReason),
    ...dish.subIngredientIds
      .filter((id) => useSoon.has(id))
      .slice(0, 1)
      .map(soonReason),
    ...dish.mainIngredientIds
      .filter((id) => available.has(id) && !useSoon.has(id))
      .slice(0, 2)
      .map((id) => ({ code: "PANTRY_STORED", text: `Tủ đang có ${name(id)}` })),
  ];
}

function items(state: MockState, includeDisliked: boolean) {
  const all = dishList(state).dishes.map((dish) => {
    const dislikedByMembers = state.members
      .filter((member) =>
        member.dislikedIngredientIds.some((id) =>
          dish.mainIngredientIds.includes(id),
        ),
      )
      .map(({ memberId, displayName }) => ({ memberId, displayName }));
    return makeSuggestion({
      dish,
      ...suggestionDetails(state, dish),
      hasDislikedMember: dislikedByMembers.length > 0,
      dislikedByMembers,
      lastCookedDateHcm: state.cookedDates[dish.id] ?? null,
    });
  });
  return {
    items: all.filter((item) => includeDisliked || !item.hasDislikedMember),
    hiddenDislikedCount: includeDisliked
      ? 0
      : all.filter((item) => item.hasDislikedMember).length,
  };
}

export function suggestions(state: MockState, url: URL) {
  const query = parseQuery(c.suggestionQuerySchema, url);
  const result = items(state, query.includeDisliked);
  return c.suggestionResponseSchema.parse({
    ...result,
    items: result.items
      .filter((item) => !query.role || item.dish.role === query.role)
      .slice(0, query.limit),
    disclaimerText: makeSuggestions().disclaimerText,
  });
}

export function swapCandidates(state: MockState, id: string, url: URL) {
  const dish = findPlanned(state, id);
  const query = parseQuery(c.swapCandidatesQuerySchema, url);
  const result = items(state, query.includeDisliked);
  return c.swapCandidatesResponseSchema.parse({
    ...result,
    items: result.items.filter(
      (item) =>
        item.dish.id !== dish.dishId &&
        item.dish.role === dish.dishSnapshot.role &&
        (!query.ingredientId ||
          item.dish.mainIngredientIds.includes(query.ingredientId)) &&
        (!query.marketGroup ||
          item.dish.mainIngredientIds.some((id) =>
            marketIngredients[query.marketGroup ?? ""]?.includes(id),
          )),
    ),
  });
}

function parseQuery<T>(schema: Parameters<typeof parse<T>>[0], url: URL) {
  return parse(schema, Object.fromEntries(url.searchParams));
}
