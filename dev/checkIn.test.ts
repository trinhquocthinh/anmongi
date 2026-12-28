// @vitest-environment node
import { afterEach, beforeEach, expect, it } from "vitest";
import * as c from "@trinhquocthinh/contracts";
import { LOT_ID_2, PLANNED_ID_1, REMINDER_ID_1 } from "../e2e/apiBaseFixtures";
import { commandId, startMock, type MockClient } from "./testClient";

let client: MockClient;
beforeEach(async () => {
  client = await startMock();
});
afterEach(async () => {
  await client.close();
});

it("rã đông cập nhật lô, nhắc nhở và retry", async () => {
  const path = `defrost-reminders/${REMINDER_ID_1}/done`;
  const body = { clientCommandId: commandId(), moveFrozenLotsToChiller: true };
  const response = await client.api(path, "POST", body);
  expect(response.status).toBe(200);
  const done = c.markDefrostDoneResponseSchema.parse(await response.json());
  expect(done.reminder.status).toBe("DONE");
  expect(done.updatedLots.find((lot) => lot.id === LOT_ID_2)?.storageZone).toBe(
    "CHILLER",
  );
  expect(await (await client.api(path, "POST", body)).json()).toEqual(done);
  const lots = c.pantryLotListResponseSchema.parse(
    await (await client.api("pantry-lots")).json(),
  );
  expect(lots.lots.find((lot) => lot.id === LOT_ID_2)?.storageZone).toBe(
    "CHILLER",
  );
  expect(
    c.defrostReminderResponseSchema.parse(
      await (await client.api("defrost-reminder")).json(),
    ).reminder,
  ).toBeNull();
  expect(
    c.plannedDishQueueSchema.parse(
      await (await client.api("planned-dishes")).json(),
    ).openDefrostReminder,
  ).toBeNull();
  expect(
    c.kitchenStatusDtoSchema.parse(await (await client.api("status")).json())
      .openDefrostReminder,
  ).toBeNull();
});

it("check-in đóng lô, gỡ khỏi hàng đợi, cập nhật lịch sử gợi ý và retry", async () => {
  const path = `planned-dishes/${PLANNED_ID_1}/check-in`;
  const body = {
    clientCommandId: commandId(),
    expectedVersion: 1,
    usedUpLotIds: [LOT_ID_2],
  };
  const preview = c.checkInPreviewResponseSchema.parse(
    await (
      await client.api(`planned-dishes/${PLANNED_ID_1}/check-in-preview`)
    ).json(),
  );
  expect(preview.matchedOpenLots.some((item) => item.lot.id === LOT_ID_2)).toBe(
    true,
  );
  const response = await client.api(path, "POST", body);
  expect(response.status).toBe(200);
  const result = c.checkInPlannedDishResponseSchema.parse(
    await response.json(),
  );
  expect(result.closedLotIds).toEqual([LOT_ID_2]);
  expect(await (await client.api(path, "POST", body)).json()).toEqual(result);
  const lots = c.pantryLotListResponseSchema.parse(
    await (await client.api("pantry-lots")).json(),
  );
  expect(lots.lots.some((lot) => lot.id === LOT_ID_2)).toBe(false);
  const closed = c.pantryLotListResponseSchema.parse(
    await (await client.api("pantry-lots?includeClosed=true")).json(),
  );
  expect(closed.lots.find((lot) => lot.id === LOT_ID_2)?.derivedStatus).toBe(
    "USED_UP",
  );
  const queue = c.plannedDishQueueSchema.parse(
    await (await client.api("planned-dishes")).json(),
  );
  expect(queue.items.some((dish) => dish.id === PLANNED_ID_1)).toBe(false);
  expect(queue.openDefrostReminder).toBeNull();
  const suggestions = c.suggestionResponseSchema.parse(
    await (await client.api("suggestions")).json(),
  );
  expect(
    suggestions.items.find((item) => item.dish.id === result.cookLog.dishId)
      ?.lastCookedDateHcm,
  ).toBe(result.cookLog.cookedDateHcm);
  const repeated = await client.api(path, "POST", {
    ...body,
    clientCommandId: commandId(2),
  });
  expect(repeated.status).toBe(409);
  expect(
    c.procurementErrorResponseSchema.parse(await repeated.json()).error.code,
  ).toBe("ERR_PLANNED_DISH_ALREADY_COOKED");
});

it("từ chối lô trùng hoặc version cũ trước khi ghi", async () => {
  const path = `planned-dishes/${PLANNED_ID_1}/check-in`;
  const duplicate = await client.api(path, "POST", {
    clientCommandId: commandId(),
    expectedVersion: 1,
    usedUpLotIds: [LOT_ID_2, LOT_ID_2],
  });
  expect(duplicate.status).toBe(422);
  expect(
    c.procurementErrorResponseSchema.parse(await duplicate.json()).error.code,
  ).toBe("ERR_DUPLICATE_BATCH_ITEM");
  const stale = await client.api(path, "POST", {
    clientCommandId: commandId(2),
    expectedVersion: 99,
    usedUpLotIds: [LOT_ID_2],
  });
  expect(stale.status).toBe(409);
  const preview = await client.api(
    `planned-dishes/${PLANNED_ID_1}/check-in-preview`,
  );
  expect(
    c.checkInPreviewResponseSchema
      .parse(await preview.json())
      .matchedOpenLots.some((item) => item.lot.id === LOT_ID_2),
  ).toBe(true);
});

it("xác nhận rã đông không chuyển ngăn vẫn được giữ sau khi sửa hàng đợi", async () => {
  const response = await client.api(
    `defrost-reminders/${REMINDER_ID_1}/done`,
    "POST",
    { clientCommandId: commandId(), moveFrozenLotsToChiller: false },
  );
  const done = c.markDefrostDoneResponseSchema.parse(await response.json());
  expect(done.updatedLots).toEqual([]);
  expect(
    (
      await client.api(`planned-dishes/${PLANNED_ID_1}`, "PATCH", {
        clientCommandId: commandId(2),
        expectedVersion: 1,
        servings: 4,
      })
    ).status,
  ).toBe(200);
  expect(
    c.defrostReminderResponseSchema.parse(
      await (await client.api("defrost-reminder")).json(),
    ).reminder,
  ).toBeNull();
});
