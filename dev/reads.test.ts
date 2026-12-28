// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as c from "@trinhquocthinh/contracts";
import { PLANNED_ID_1 } from "../e2e/apiBaseFixtures";
import { hcmDate } from "./state";
import { startMock, type MockClient } from "./testClient";

let client: MockClient;
beforeEach(async () => {
  client = await startMock();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await client.close();
});

const reads = [
  ["status", c.kitchenStatusDtoSchema],
  ["profile", c.kitchenProfileResponseSchema],
  ["member-preferences", c.memberPreferencesResponseSchema],
  ["dishes", c.dishListResponseSchema],
  ["pantry-lots", c.pantryLotListResponseSchema],
  [
    "pantry-lots?storageZone=FREEZER&includeClosed=true",
    c.pantryLotListResponseSchema,
  ],
  ["use-soon", c.useSoonViewDtoSchema],
  ["planned-dishes", c.plannedDishQueueSchema],
  ["defrost-reminder", c.defrostReminderResponseSchema],
  ["suggestions?role=MAIN&includeDisliked=false", c.suggestionResponseSchema],
  [
    `planned-dishes/${PLANNED_ID_1}/check-in-preview`,
    c.checkInPreviewResponseSchema,
  ],
  [
    `planned-dishes/${PLANNED_ID_1}/swap-candidates?marketGroup=FISH&includeDisliked=false`,
    c.swapCandidatesResponseSchema,
  ],
] as const;

it.each(reads)("GET %s hợp contracts", async (path, schema) => {
  const response = await client.api(path);
  expect(response.status).toBe(200);
  expect(schema.safeParse(await response.json()).success).toBe(true);
});

it("ngày lô theo hôm nay tại HCM và hồ sơ có sẵn", async () => {
  const soon = c.useSoonViewDtoSchema.parse(
    await (await client.api("use-soon")).json(),
  );
  expect(soon.items[0]?.reviewDate).toBe(hcmDate());
  const status = c.kitchenStatusDtoSchema.parse(
    await (await client.api("status")).json(),
  );
  expect(status.hasKitchenProfile).toBe(true);
  const profile = c.kitchenProfileResponseSchema.parse(
    await (await client.api("profile")).json(),
  );
  const queue = c.plannedDishQueueSchema.parse(
    await (await client.api("planned-dishes")).json(),
  );
  expect(profile.profile?.queueVersion).toBe(queue.queueVersion);
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-31T18:00:00Z"));
  expect(hcmDate()).toBe("2027-01-01");
  expect(hcmDate(-1)).toBe("2026-12-31");
  vi.useRealTimers();
});

it("bếp mới không có hồ sơ, khởi động lại không giữ dữ liệu", async () => {
  await client.close();
  client = await startMock(false, true);
  const status = c.kitchenStatusDtoSchema.parse(
    await (await client.api("status")).json(),
  );
  expect(status.hasKitchenProfile).toBe(false);
  expect(status.plannedDishCount).toBe(0);
  expect(
    c.kitchenProfileResponseSchema.parse(
      await (await client.api("profile")).json(),
    ).profile,
  ).toBeNull();
});

it("404 cảnh báo chỉ method và pathname; mọi API đều được giữ tại mock", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const response = await client.request("/api/unknown?secret=hidden", {
    headers: { Cookie: "anmongi_mock_session=1" },
  });
  expect(response.status).toBe(404);
  expect(
    c.procurementErrorResponseSchema.parse(await response.json()).error.code,
  ).toBe("ERR_NOT_FOUND");
  expect(warn).toHaveBeenCalledExactlyOnceWith(
    "[anmongi mock] Chưa hỗ trợ GET /api/unknown",
  );
});

it.each(["{broken", '"' + "a".repeat(1_048_576) + '"'])(
  "body lỗi trả 400, server vẫn sống",
  async (body) => {
    const response = await client.request("/api/v1/kitchen/profile", {
      method: "PUT",
      headers: {
        Cookie: "anmongi_mock_session=1",
        "Content-Type": "application/json",
      },
      body,
    });
    expect(response.status).toBe(400);
    expect(
      c.procurementErrorResponseSchema.parse(await response.json()).error.code,
    ).toBe("ERR_VALIDATION");
    expect((await client.api("status")).status).toBe(200);
  },
);
