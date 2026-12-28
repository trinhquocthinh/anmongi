// @vitest-environment node
import { afterEach, beforeEach, expect, it } from "vitest";
import * as c from "@trinhquocthinh/contracts";
import { MEMBER_ID_1 } from "../e2e/apiBaseFixtures";
import { commandId, startMock, type MockClient } from "./testClient";

let client: MockClient;
beforeEach(async () => {
  client = await startMock();
});
afterEach(async () => {
  await client.close();
});

it("lưu hồ sơ, yêu thích và đọc nhất quán ở danh mục/gợi ý", async () => {
  const body = {
    clientCommandId: commandId(),
    region: "NORTH",
    defaultServings: 5,
    favoriteDishIds: ["dish_seed_thit_kho"],
  };
  const saved = c.kitchenProfileResponseSchema.parse(
    await (await client.api("profile", "PUT", body)).json(),
  );
  expect(saved.profile?.defaultServings).toBe(5);
  expect(
    c.kitchenProfileResponseSchema.parse(
      await (await client.api("profile")).json(),
    ),
  ).toEqual(saved);
  const dishes = c.dishListResponseSchema.parse(
    await (await client.api("dishes")).json(),
  );
  expect(
    dishes.dishes.filter((dish) => dish.isFavorite).map((dish) => dish.id),
  ).toEqual(body.favoriteDishIds);
  const suggestions = c.suggestionResponseSchema.parse(
    await (await client.api("suggestions")).json(),
  );
  expect(
    suggestions.items.find((item) => item.dish.id === "dish_seed_thit_kho")
      ?.dish.isFavorite,
  ).toBe(true);
  const retry = await client.api("profile", "PUT", body);
  expect(await retry.json()).toEqual(saved);
  const conflict = await client.api("profile", "PUT", {
    ...body,
    defaultServings: 6,
  });
  expect(conflict.status).toBe(409);
  expect(
    c.procurementErrorResponseSchema.parse(await conflict.json()).error.code,
  ).toBe("ERR_COMMAND_ID_CONFLICT");
});

it("lưu sở thích và phản ánh bộ lọc món không ăn", async () => {
  const body = {
    clientCommandId: commandId(),
    prepTags: ["SOFT"],
    likedIngredientIds: ["ing_pork"],
    likedCookMethods: ["BRAISE"],
    dislikedIngredientIds: ["ing_fish"],
  };
  const response = await client.api(
    `member-preferences/${MEMBER_ID_1}`,
    "PUT",
    body,
  );
  expect(response.status).toBe(200);
  const saved = c.memberPreferenceDtoSchema.parse(await response.json());
  const members = c.memberPreferencesResponseSchema.parse(
    await (await client.api("member-preferences")).json(),
  );
  expect(
    members.members.find((member) => member.memberId === MEMBER_ID_1),
  ).toEqual(saved);
  const hidden = c.suggestionResponseSchema.parse(
    await (await client.api("suggestions?includeDisliked=false")).json(),
  );
  expect(hidden.hiddenDislikedCount).toBeGreaterThan(0);
  expect(
    hidden.items.every(
      (item) => !item.dish.mainIngredientIds.includes("ing_fish"),
    ),
  ).toBe(true);
  const all = c.suggestionResponseSchema.parse(
    await (await client.api("suggestions?includeDisliked=true")).json(),
  );
  expect(all.items.some((item) => item.hasDislikedMember)).toBe(true);
});

it("thêm nguyên liệu, retry không nhân đôi và đọc lại", async () => {
  const body = {
    clientCommandId: commandId(),
    ingredientId: "ing_tofu",
    label: "Đậu hũ mới mua",
    categoryCode: "LEAFY_VEG_TOFU",
    storageZone: "CHILLER",
    lotSize: "SINGLE_MEAL",
  };
  const created = c.pantryLotDtoSchema.parse(
    await (await client.api("pantry-lots", "POST", body)).json(),
  );
  expect(await (await client.api("pantry-lots", "POST", body)).json()).toEqual(
    created,
  );
  const lots = c.pantryLotListResponseSchema.parse(
    await (await client.api("pantry-lots")).json(),
  ).lots;
  expect(lots.filter((lot) => lot.id === created.id)).toEqual([created]);
});

it.each([
  ["profile", "PUT", {}, "ERR_VALIDATION", 400],
  [
    "profile",
    "PUT",
    { clientCommandId: commandId(), region: "SOUTH", defaultServings: 0 },
    "ERR_INVALID_SERVINGS",
    422,
  ],
  [
    "pantry-lots",
    "POST",
    { clientCommandId: commandId(), label: "X", categoryCode: "bad" },
    "ERR_INVALID_SHELF_LIFE_CATEGORY",
    422,
  ],
  [
    "pantry-lots",
    "POST",
    {
      clientCommandId: commandId(),
      label: "X",
      categoryCode: "LEAFY_VEG_TOFU",
      storageZone: "bad",
    },
    "ERR_INVALID_STORAGE_ZONE",
    422,
  ],
  [
    `member-preferences/${MEMBER_ID_1}`,
    "PUT",
    {
      clientCommandId: commandId(),
      prepTags: ["bad"],
      likedIngredientIds: [],
      likedCookMethods: [],
      dislikedIngredientIds: [],
    },
    "ERR_INVALID_MEMBER_PREFERENCE",
    422,
  ],
] as const)("kiểm request %s", async (path, method, body, code, status) => {
  const response = await client.api(path, method, body);
  expect(response.status).toBe(status);
  expect(
    c.procurementErrorResponseSchema.parse(await response.json()).error.code,
  ).toBe(code);
});

it("khởi động lại trả về dữ liệu ban đầu", async () => {
  await client.api("profile", "PUT", {
    clientCommandId: commandId(),
    region: "NORTH",
    defaultServings: 8,
    favoriteDishIds: [],
  });
  await client.close();
  client = await startMock();
  const reset = c.kitchenProfileResponseSchema.parse(
    await (await client.api("profile")).json(),
  );
  expect(reset.profile?.region).toBe("SOUTH");
  expect(reset.profile?.defaultServings).toBe(3);
  expect(reset.favoriteDishIds).toEqual(["dish_seed_ca_kho"]);
});
const batchItem = {
  label: "Thịt heo",
  productCode: null,
  categoryCode: "RAW_MEAT_SEAFOOD",
  storageZone: "CHILLER",
  lotSize: "SINGLE_MEAL",
  packageExpiryDate: null,
};
it("[SPEC-013] TC-154 batch lưu nhiều lô, retry không nhân đôi, khác nội dung trả 409", async () => {
  const body = {
    clientCommandId: commandId(),
    items: [
      batchItem,
      { ...batchItem, label: "Thịt bò", storageZone: "FREEZER" },
    ],
  };
  const first = await client.api("pantry-lots/batch", "POST", body);
  expect(first.status).toBe(200);
  const saved = c.createPantryLotBatchResponseSchema.parse(await first.json());
  const labels = saved.createdLots.map((lot) => lot.label);
  expect(labels).toEqual(["Thịt heo", "Thịt bò"]);
  expect(
    await (await client.api("pantry-lots/batch", "POST", body)).json(),
  ).toEqual(saved);
  const lots = c.pantryLotListResponseSchema.parse(
    await (await client.api("pantry-lots")).json(),
  ).lots;
  expect(
    lots.filter((lot) =>
      saved.createdLots.some((created) => created.id === lot.id),
    ),
  ).toEqual(saved.createdLots);
  const conflict = await client.api("pantry-lots/batch", "POST", {
    ...body,
    items: [batchItem],
  });
  expect(conflict.status).toBe(409);
  expect(
    c.procurementErrorResponseSchema.parse(await conflict.json()).error.code,
  ).toBe("ERR_COMMAND_ID_CONFLICT");
});
it.each([
  { items: [] },
  { items: Array.from({ length: 51 }, () => batchItem) },
  { items: [{ ...batchItem, quantity: 2 }] },
  { items: [{ ...batchItem, productCode: "unknown" }] },
])(
  "[SPEC-013] TC-153 batch sai schema bị từ chối không ghi lô",
  async ({ items }) => {
    const before = await (await client.api("pantry-lots")).json();
    const result = await client.api("pantry-lots/batch", "POST", {
      clientCommandId: commandId(),
      items,
    });
    expect(result.status).toBe(400);
    expect(
      c.procurementErrorResponseSchema.parse(await result.json()).error.code,
    ).toBe("ERR_VALIDATION");
    expect(await (await client.api("pantry-lots")).json()).toEqual(before);
  },
);
it("[SPEC-013] TC-153 batch có dòng lỗi miền không ghi dở dang", async () => {
  const before = await (await client.api("pantry-lots")).json();
  const result = await client.api("pantry-lots/batch", "POST", {
    clientCommandId: commandId(),
    items: [batchItem, { ...batchItem, storageZone: "bad" }],
  });
  expect(result.status).toBe(422);
  expect(
    c.procurementErrorResponseSchema.parse(await result.json()).error.code,
  ).toBe("ERR_INVALID_STORAGE_ZONE");
  expect(await (await client.api("pantry-lots")).json()).toEqual(before);
});
