import { parse } from "./errors";
import * as c from "@trinhquocthinh/contracts";
import { makeSuggestion } from "../e2e/apiBaseFixtures";
import { makeSuggestions } from "../e2e/apiFixtures";
import { findPlanned } from "./queue";
import { dishList, type MockState } from "./state";

const marketIngredients: Record<string, string[]> = {
  FISH: ["ing_fish"],
  PORK: ["ing_pork"],
  CHICKEN: ["ing_chicken"],
  BEEF: ["ing_beef"],
  EGG_TOFU: ["ing_tofu", "ing_tomato"],
  VEG: ["ing_greens", "ing_tomato"],
};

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
