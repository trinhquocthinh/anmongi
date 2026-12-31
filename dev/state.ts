import { makeShoppingList } from "../e2e/shoppingFixtures";
import { makeDish, makeLot } from "../e2e/apiBaseFixtures";
import {
  makeDishList,
  makeMemberPreferences,
  makePantryLots,
  makePlannedQueue,
  makeProfile,
  makeSuggestions,
  makeSwapCandidates,
} from "../e2e/apiFixtures";

export function hcmDate(offset = 0): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function seedCatalog() {
  const catalog = makeDishList();
  for (const item of [
    ...makeSuggestions().items,
    ...makeSwapCandidates().items,
  ]) {
    if (!catalog.dishes.some((dish) => dish.id === item.dish.id))
      catalog.dishes.push(item.dish);
  }
  catalog.ingredients.push(
    { id: "ing_tofu", name: "Đậu hũ" },
    { id: "ing_greens", name: "Cải thìa" },
  );
  catalog.dishes.push(
    makeDish({
      id: "dish_seed_rau_xao",
      name: "Cải thìa xào",
      role: "SIDE_SOUP_VEG",
      cookMethod: "STIR_FRY",
      mainIngredientIds: ["ing_greens"],
      isFavorite: false,
    }),
  );
  catalog.mainSeedCount = catalog.dishes.filter(
    (dish) => dish.role === "MAIN",
  ).length;
  return catalog;
}

function seedLots() {
  const lots = makePantryLots().lots.map((lot) => ({
    ...lot,
    originDate: hcmDate(-1),
    reviewDate: hcmDate(lot.derivedStatus === "USE_SOON" ? 0 : 5),
    createdAt: new Date().toISOString(),
  }));
  lots.push(
    makeLot({
      id: "55555555-5555-4555-8555-555555555504",
      ingredientId: "ing_tofu",
      label: "Đậu hũ",
      categoryCode: "LEAFY_VEG_TOFU",
      originDate: hcmDate(),
      reviewDate: hcmDate(2),
      derivedStatus: "STORED",
      createdAt: new Date().toISOString(),
    }),
  );
  return lots;
}

export function createState(newKitchen = false) {
  const catalog = seedCatalog();
  const lots = seedLots();
  const queue = makePlannedQueue();
  if (newKitchen) {
    queue.items = [];
    queue.openDefrostReminder = null;
  }
  return {
    catalog,
    shoppingItems: newKitchen
      ? []
      : Object.values(makeShoppingList().toBuy)
          .flat()
          .concat(
            Object.values(makeShoppingList().inStockCheck).flat(),
            makeShoppingList().boughtPendingStore,
          ),
    lots,
    queue,
    profile: {
      ...makeProfile(!newKitchen),
      profile: newKitchen
        ? null
        : { ...makeProfile(true).profile!, queueVersion: queue.queueVersion },
    },
    members: makeMemberPreferences().members,
    history: [] as typeof queue.items,
    cookedDates: {} as Record<string, string>,
    completedDefrost: new Set<string>(),
    commands: new Map<string, { signature: string; body: unknown }>(),
    captureResults: new Map<
      string,
      import("@trinhquocthinh/contracts").CaptureResult
    >(),
  };
}

export type MockState = ReturnType<typeof createState>;

export function openLots(state: MockState) {
  return state.lots.filter(
    (lot) =>
      lot.derivedStatus !== "USED_UP" && lot.derivedStatus !== "DISCARDED",
  );
}

export function dishList(state: MockState) {
  return {
    ...state.catalog,
    dishes: state.catalog.dishes.map((dish) => ({
      ...dish,
      isFavorite: state.profile.favoriteDishIds.includes(dish.id),
    })),
  };
}
