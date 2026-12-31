import * as c from "@trinhquocthinh/contracts";
import { HOUSEHOLD_ID, MEMBER_ID_1 } from "../e2e/apiBaseFixtures";
import { MockError, parse } from "./errors";
import type { MockState } from "./state";

export function mockIdentity() {
  return c.meResponseSchema.parse({
    accountId: MEMBER_ID_1,
    accountType: "GOOGLE",
    displayName: "Bếp nhà",
    email: "bep@example.test",
    adultConfirmed: true,
    displayPreference: { largeText: false, showReminderContent: true },
    household: {
      householdId: HOUSEHOLD_ID,
      displayName: "Bếp nhà",
      role: "OWNER",
      status: "ACTIVE",
    },
  });
}

type Dispatch = (
  state: MockState,
  method: string,
  url: URL,
  body: unknown,
  headers: Record<string, unknown>,
) => unknown;

export function capture(state: MockState, body: unknown, dispatch: Dispatch) {
  const command = parse(c.procurementCaptureCommandSchema, body);
  const saved = state.captureResults.get(command.clientCommandId);
  if (saved) return saved;
  if (
    command.actorAccountId !== MEMBER_ID_1 ||
    command.householdId !== HOUSEHOLD_ID
  )
    return reject(
      command.clientCommandId,
      new MockError("ERR_NOT_HOUSEHOLD_MEMBER"),
    );
  const { itemId, plannedDishId, ...payload } = command.payload as Record<
    string,
    unknown
  >;
  const paths = {
    SHOPPING_ITEM_ADD: "shopping-items",
    SHOPPING_ITEM_SET_BOUGHT: `shopping-items/${String(itemId)}/bought`,
    LOT_STORE_FROM_BOUGHT: "pantry-lots/store-from-bought",
    PLANNED_DISH_SWAP: `planned-dishes/${String(plannedDishId)}/swap`,
    PLANNED_DISH_CHECK_IN: `planned-dishes/${String(plannedDishId)}/check-in`,
  };
  let result: c.CaptureResult;
  try {
    const value = dispatch(
      state,
      "POST",
      new URL(`/api/v1/kitchen/${paths[command.type]}`, "http://mock.invalid"),
      { ...payload, clientCommandId: command.clientCommandId },
      {},
    );
    const entityId =
      value && typeof value === "object" && "id" in value
        ? String(value.id)
        : command.clientCommandId;
    result = c.captureResultSchema.parse({
      clientCommandId: command.clientCommandId,
      status: "ACCEPTED",
      resultRef: {
        entityType: c.PROCUREMENT_CAPTURE_RESULT_ENTITY[command.type],
        entityId,
      },
    });
  } catch (error) {
    if (!(error instanceof MockError)) throw error;
    result = reject(command.clientCommandId, error);
  }
  state.captureResults.set(command.clientCommandId, result);
  return result;
}

function reject(clientCommandId: string, error: MockError) {
  return c.captureResultSchema.parse({
    clientCommandId,
    status: "REJECTED",
    error: { code: error.code, message: error.message },
  });
}
