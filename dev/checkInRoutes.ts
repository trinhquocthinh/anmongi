import { randomUUID } from "node:crypto";
import * as c from "@trinhquocthinh/contracts";
import { HOUSEHOLD_ID, MEMBER_ID_1 } from "../e2e/apiBaseFixtures";
import { MockError, parse } from "./errors";
import { findPlanned, finishPlanned, refreshQueue } from "./queue";
import { hcmDate, openLots, type MockState } from "./state";

export function preview(state: MockState, id: string) {
  const plannedDish = findPlanned(state, id);
  const ingredients = [
    ...plannedDish.dishSnapshot.mainIngredients,
    ...plannedDish.dishSnapshot.subIngredients,
  ];
  return c.checkInPreviewResponseSchema.parse({
    plannedDish,
    matchedOpenLots: openLots(state)
      .filter((lot) =>
        ingredients.some((item) => item.ingredientId === lot.ingredientId),
      )
      .map((lot) => ({ lot, defaultAction: "REMAINING" })),
  });
}

export function checkIn(state: MockState, id: string, body: unknown) {
  const input = parse(c.checkInPlannedDishRequestSchema, body);
  const dish = findPlanned(state, id, input.expectedVersion);
  if (new Set(input.usedUpLotIds).size !== input.usedUpLotIds.length)
    throw new MockError("ERR_DUPLICATE_BATCH_ITEM");
  const matched = preview(state, id).matchedOpenLots.map((item) => item.lot.id);
  for (const lotId of input.usedUpLotIds) {
    const lot = state.lots.find((item) => item.id === lotId);
    if (!lot) throw new MockError("ERR_NOT_FOUND");
    if (["USED_UP", "DISCARDED"].includes(lot.derivedStatus))
      throw new MockError("ERR_LOT_ALREADY_CLOSED");
    if (!matched.includes(lotId)) throw new MockError("ERR_VALIDATION");
  }
  state.lots.forEach((lot) => {
    if (input.usedUpLotIds.includes(lot.id)) lot.derivedStatus = "USED_UP";
  });
  finishPlanned(state, dish, "COOKED");
  state.cookedDates[dish.dishId] = hcmDate();
  refreshQueue(state);
  return c.checkInPlannedDishResponseSchema.parse({
    cookLog: {
      id: randomUUID(),
      householdId: HOUSEHOLD_ID,
      plannedDishId: dish.id,
      dishId: dish.dishId,
      dishSnapshot: dish.dishSnapshot,
      cookedDateHcm: hcmDate(),
      createdByAccountId: MEMBER_ID_1,
      createdAt: new Date().toISOString(),
    },
    closedLotIds: input.usedUpLotIds,
    remainingLotIds: matched.filter(
      (lotId) => !input.usedUpLotIds.includes(lotId),
    ),
    openDefrostReminder: state.queue.openDefrostReminder,
  });
}

export function defrost(state: MockState, id: string, body: unknown) {
  const input = parse(c.markDefrostDoneRequestSchema, body);
  const reminder = state.queue.openDefrostReminder;
  if (!reminder || reminder.id !== id) throw new MockError("ERR_NOT_FOUND");
  const updatedLots = input.moveFrozenLotsToChiller
    ? openLots(state).filter(
        (lot) =>
          lot.storageZone === "FREEZER" &&
          reminder.frozenLotTokens.some(
            (token) =>
              token.lotId === lot.id &&
              token.freezerGeneration === lot.freezerGeneration,
          ),
      )
    : [];
  updatedLots.forEach((lot) => {
    lot.storageZone = "CHILLER";
    lot.reviewDate = hcmDate(1);
    lot.derivedStatus = "USE_SOON";
  });
  const done = {
    ...reminder,
    status: "DONE",
    updatedAt: new Date().toISOString(),
  };
  state.completedDefrost.add(reminder.plannedDishId);
  state.queue.openDefrostReminder = null;
  return c.markDefrostDoneResponseSchema.parse({ reminder: done, updatedLots });
}
