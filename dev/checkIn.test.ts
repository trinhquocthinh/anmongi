// @vitest-environment node
import { afterEach, beforeEach, expect, it } from "vitest";
import * as c from "@trinhquocthinh/contracts";
import {
  LOT_ID_2,
  makeDish,
  makeLot,
  PLANNED_ID_1,
  REMINDER_ID_1,
} from "../e2e/apiBaseFixtures";
import { createState } from "./state";
import { suggestions } from "./suggestions";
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
  const before = c.suggestionResponseSchema.parse(
    await (await client.api("suggestions")).json(),
  );
  const fishBefore = before.items.find(
    (item) => item.dish.id === "dish_seed_ca_kho",
  )!;
  expect(
    fishBefore.reasons.some(
      ({ text }) => text === "Món ruột của nhà" || text.startsWith("Tủ "),
    ),
  ).toBe(true);
  expect(fishBefore.missingIngredientsToBuy).not.toContainEqual({
    ingredientId: "ing_fish",
    label: "Cá lóc",
  });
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
  const fishAfter = suggestions.items.find(
    (item) => item.dish.id === result.cookLog.dishId,
  )!;
  expect(fishAfter.lastCookedDateHcm).toBe(result.cookLog.cookedDateHcm);
  expect(fishAfter.reasons).toContainEqual({
    code: "COOKED_RECENTLY",
    text: "0 ngày trước vừa nấu",
  });
  expect(fishAfter.reasons.map((reason) => reason.text)).not.toContain(
    "Món ruột của nhà",
  );
  expect(fishAfter.missingIngredientsToBuy).toContainEqual({
    ingredientId: "ing_fish",
    label: "Cá lóc",
  });
  const repeated = await client.api(path, "POST", {
    ...body,
    clientCommandId: commandId(2),
  });
  expect(repeated.status).toBe(409);
  expect(
    c.procurementErrorResponseSchema.parse(await repeated.json()).error.code,
  ).toBe("ERR_PLANNED_DISH_ALREADY_COOKED");
});

it("gợi ý lấy lý do từ tủ theo thứ tự và giới hạn cho nguyên liệu chính, phụ", () => {
  const state = createState();
  const mainIngredientIds = ["soon", "stored"].flatMap((prefix) =>
    [1, 2, 3].map((index) => `ing_${prefix}${index}`),
  );
  const subIngredientIds = ["ing_sub1", "ing_sub2"];
  state.catalog.dishes = [makeDish({ mainIngredientIds, subIngredientIds })];
  state.catalog.ingredients = [...mainIngredientIds, ...subIngredientIds].map(
    (id) => ({ id, name: `Tên ${id}` }),
  );
  state.lots = [...mainIngredientIds, ...subIngredientIds].map((id) =>
    makeLot({
      ingredientId: id,
      derivedStatus: id.startsWith("ing_stored")
        ? "STORED"
        : id === "ing_soon1"
          ? "REVIEW"
          : "USE_SOON",
    }),
  );
  state.lots.push(
    makeLot({ ingredientId: "ing_soon1", derivedStatus: "STORED" }),
  );
  const item = suggestions(state, new URL("http://dev/suggestions")).items[0]!;
  expect(item.reasons).toEqual([
    { code: "PANTRY_USE_SOON", text: "Tủ còn tên ing_soon1 sắp cần dùng" },
    { code: "PANTRY_USE_SOON", text: "Tủ còn tên ing_soon2 sắp cần dùng" },
    { code: "PANTRY_USE_SOON", text: "Tủ còn tên ing_sub1 sắp cần dùng" },
    { code: "PANTRY_STORED", text: "Tủ đang có tên ing_stored1" },
    { code: "PANTRY_STORED", text: "Tủ đang có tên ing_stored2" },
    { code: "NOT_COOKED_RECENTLY", text: "Món ruột của nhà" },
  ]);
});

it("danh sách mua loại trùng, chỉ tính STORED/USE_SOON và dùng id khi thiếu tên", () => {
  const state = createState();
  state.catalog.dishes = [
    makeDish({
      mainIngredientIds: ["ing_fish", "ing_unknown", "ing_stored", "ing_soon"],
      subIngredientIds: ["ing_unknown", "ing_closed", "ing_discarded"],
    }),
  ];
  state.lots = [
    makeLot({ ingredientId: "ing_fish", derivedStatus: "REVIEW" }),
    makeLot({ ingredientId: "ing_stored", derivedStatus: "STORED" }),
    makeLot({ ingredientId: "ing_soon", derivedStatus: "USE_SOON" }),
    makeLot({ ingredientId: "ing_closed", derivedStatus: "USED_UP" }),
    makeLot({ ingredientId: "ing_discarded", derivedStatus: "DISCARDED" }),
  ];
  const item = suggestions(state, new URL("http://dev/suggestions")).items[0]!;
  expect(item.missingIngredientsToBuy).toEqual([
    { ingredientId: "ing_fish", label: "Cá lóc" },
    { ingredientId: "ing_unknown", label: "ing_unknown" },
    { ingredientId: "ing_closed", label: "ing_closed" },
    { ingredientId: "ing_discarded", label: "ing_discarded" },
  ]);
  expect(item.reasons).toContainEqual({
    code: "PANTRY_STORED",
    text: "Tủ đang có ing_stored",
  });
});

it("gợi ý dùng lý do vùng miền khi không có tủ, món ruột hay lịch sử nấu", () => {
  const state = createState();
  state.lots = [];
  state.profile.favoriteDishIds = [];
  const item = suggestions(state, new URL("http://dev/suggestions")).items[0]!;
  expect(item.reasons).toEqual([
    { code: "REGIONAL_DEFAULT", text: "Món cơm nhà hợp khẩu vị vùng miền" },
  ]);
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
