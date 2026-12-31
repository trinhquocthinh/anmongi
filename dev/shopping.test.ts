// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  shoppingListResponseSchema,
  storeFromBoughtResponseSchema,
  supplyNeedDtoSchema,
} from "@trinhquocthinh/contracts";
import { commandId, startMock } from "./testClient";
describe("dev shopping endpoints", () => {
  it("lists, adds, merges, marks bought, stores atomically, removes and replays command ids", async () => {
    const { api } = await startMock();
    const list = await api("shopping-items");
    expect(list.status).toBe(200);
    shoppingListResponseSchema.parse(await list.json());
    const body = {
      clientCommandId: commandId(101),
      label: "Đồ thử",
      aisle: "OTHER",
      sourceKind: "MANUAL",
    };
    const added = supplyNeedDtoSchema.parse(
      await (await api("shopping-items", "POST", body)).json(),
    );
    const again = await (await api("shopping-items", "POST", body)).json();
    expect(again).toEqual(added);
    const bought = await api(`shopping-items/${added.id}/bought`, "POST", {
      clientCommandId: commandId(102),
    });
    expect(bought.status).toBe(200);
    const input = {
      clientCommandId: commandId(103),
      items: [
        {
          supplyNeedId: added.id,
          categoryCodeOverride: "LEAFY_VEG_TOFU",
          storageZoneOverride: "CHILLER",
          lotSizeOverride: "SINGLE_MEAL",
        },
      ],
    };
    const result = await api("pantry-lots/store-from-bought", "POST", input);
    expect(result.status).toBe(200);
    const stored = storeFromBoughtResponseSchema.parse(await result.json());
    expect(stored.createdLots[0]?.sourceSupplyNeedId).toBe(added.id);
    const duplicate = await api("pantry-lots/store-from-bought", "POST", {
      ...input,
      clientCommandId: commandId(104),
    });
    expect(duplicate.status).toBe(409);
    const pending = await (await api("shopping-items")).json();
    expect(JSON.stringify(pending)).not.toContain("Đồ thử");
    const other = supplyNeedDtoSchema.parse(
      await (
        await api("shopping-items", "POST", {
          ...body,
          label: "Xóa thử",
          clientCommandId: commandId(105),
        })
      ).json(),
    );
    const deleted = await api(
      `shopping-items/${other.id}`,
      "DELETE",
      undefined,
      { "X-Client-Command-Id": commandId(106) },
    );
    expect(deleted.status).toBe(200);
  });
});
