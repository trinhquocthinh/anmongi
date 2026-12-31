// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  captureResultSchema,
  meResponseSchema,
} from "@trinhquocthinh/contracts";
import { handleApi } from "./api";
import { createState } from "./state";
import { HOUSEHOLD_ID, MEMBER_ID_1 } from "../e2e/apiBaseFixtures";
import { createUuidV7 } from "../src/shared/utils/ids/createUuidV7";

describe("capture mock endpoints", () => {
  it("provides identity and replays an offline add across both write paths", () => {
    const state = createState();
    const me = handleApi(
      state,
      "GET",
      new URL("http://x/api/v1/me"),
      undefined,
      {},
    );
    expect(meResponseSchema.safeParse(me).success).toBe(true);
    const clientCommandId = createUuidV7();
    const command = {
      clientCommandId,
      householdId: HOUSEHOLD_ID,
      actorAccountId: MEMBER_ID_1,
      domainAppKey: "procurement",
      type: "SHOPPING_ITEM_ADD",
      createdAt: new Date().toISOString(),
      payload: { label: "Bí đỏ", sourceKind: "MANUAL" },
    };
    const url = new URL("http://x/api/v1/capture-commands");
    const result = handleApi(state, "POST", url, command, {});
    expect(captureResultSchema.parse(result).status).toBe("ACCEPTED");
    expect(handleApi(state, "POST", url, command, {})).toEqual(result);
    const direct = handleApi(
      state,
      "POST",
      new URL("http://x/api/v1/kitchen/shopping-items"),
      { ...command.payload, clientCommandId },
      {},
    );
    expect(direct).toMatchObject({ label: "Bí đỏ" });
    expect(state.shoppingItems.filter((i) => i.label === "Bí đỏ")).toHaveLength(
      1,
    );
  });
  it("returns terminal domain failures as REJECTED", () => {
    const result = handleApi(
      createState(),
      "POST",
      new URL("http://x/api/v1/capture-commands"),
      {
        clientCommandId: createUuidV7(),
        householdId: HOUSEHOLD_ID,
        actorAccountId: MEMBER_ID_1,
        domainAppKey: "procurement",
        type: "SHOPPING_ITEM_SET_BOUGHT",
        createdAt: new Date().toISOString(),
        payload: { itemId: crypto.randomUUID() },
      },
      {},
    );
    expect(result).toMatchObject({
      status: "REJECTED",
      error: { code: "ERR_NOT_FOUND" },
    });
  });
});
