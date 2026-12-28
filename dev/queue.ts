import { randomUUID } from "node:crypto";
import type { PlannedDishDto } from "@trinhquocthinh/contracts";
import type { MockState } from "./state";
import { MockError, servings } from "./errors";

export function findPlanned(
  state: MockState,
  id: string,
  expectedVersion?: number,
) {
  const dish = [...state.queue.items, ...state.history].find(
    (item) => item.id === id,
  );
  if (!dish) throw new MockError("ERR_NOT_FOUND");
  if (dish.status !== "PLANNED")
    throw new MockError(
      dish.status === "COOKED"
        ? "ERR_PLANNED_DISH_ALREADY_COOKED"
        : "ERR_PLANNED_DISH_NOT_PLANNED",
    );
  if (expectedVersion !== undefined && expectedVersion !== dish.version) {
    throw new MockError("ERR_STALE_PLANNED_DISH_VERSION", {
      currentPlannedDish: dish,
    });
  }
  return dish;
}

export function makePlanned(
  state: MockState,
  dishId: string,
  count?: number,
): PlannedDishDto {
  const dish = state.catalog.dishes.find((item) => item.id === dishId);
  if (!dish) throw new MockError("ERR_DISH_NOT_FOUND");
  const ingredients = (ids: string[]) =>
    ids.map((ingredientId) => ({
      ingredientId,
      label:
        state.catalog.ingredients.find((item) => item.id === ingredientId)
          ?.name ?? ingredientId,
      aisle: "OTHER" as const,
    }));
  return {
    id: randomUUID(),
    dishId,
    dishSnapshot: {
      name: dish.name,
      role: dish.role,
      mainIngredients: ingredients(dish.mainIngredientIds),
      subIngredients: ingredients(dish.subIngredientIds),
    },
    servings: servings(count ?? state.profile.profile?.defaultServings ?? 3),
    sortOrder: state.queue.items.length + 1,
    status: "PLANNED",
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function refreshQueue(state: MockState) {
  state.queue.queueVersion++;
  state.queue.items.forEach((dish, index) => {
    if (dish.sortOrder !== index + 1) {
      dish.version++;
      dish.updatedAt = new Date().toISOString();
    }
    dish.sortOrder = index + 1;
  });
  if (state.profile.profile)
    state.profile.profile.queueVersion = state.queue.queueVersion;
  refreshReminder(state);
  return state.queue;
}

function refreshReminder(state: MockState) {
  const first = state.queue.items[0];
  if (first && state.completedDefrost.has(first.id)) {
    state.queue.openDefrostReminder = null;
    return;
  }
  const previous = state.queue.openDefrostReminder;
  if (previous && previous.plannedDishId === first?.id) return;
  const frozen = state.lots.filter(
    (lot) =>
      lot.storageZone === "FREEZER" &&
      !["USED_UP", "DISCARDED"].includes(lot.derivedStatus) &&
      first?.dishSnapshot.mainIngredients.some(
        (item) => item.ingredientId === lot.ingredientId,
      ),
  );
  state.queue.openDefrostReminder =
    first && frozen.length
      ? {
          id: randomUUID(),
          plannedDishId: first.id,
          plannedDishName: first.dishSnapshot.name,
          frozenIngredientLabels: frozen.map((lot) => lot.label),
          frozenLotTokens: frozen.map((lot) => ({
            lotId: lot.id,
            freezerGeneration: lot.freezerGeneration,
          })),
          status: "OPEN",
          updatedAt: new Date().toISOString(),
        }
      : null;
}

export function finishPlanned(
  state: MockState,
  dish: PlannedDishDto,
  status: PlannedDishDto["status"],
) {
  state.queue.items = state.queue.items.filter((item) => item.id !== dish.id);
  Object.assign(dish, {
    status,
    sortOrder: null,
    version: dish.version + 1,
    updatedAt: new Date().toISOString(),
  });
  state.history.push(dish);
}
