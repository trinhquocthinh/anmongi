// @vitest-environment node
import { afterEach, beforeEach, expect, it } from "vitest";
import * as c from "@trinhquocthinh/contracts";
import { PLANNED_ID_1, PLANNED_ID_2 } from "../e2e/apiBaseFixtures";
import { commandId, startMock, type MockClient } from "./testClient";

let client: MockClient;
beforeEach(async () => {
  client = await startMock();
});
afterEach(async () => {
  await client.close();
});
const getQueue = async () =>
  c.plannedDishQueueSchema.parse(
    await (await client.api("planned-dishes")).json(),
  );

it("thêm, chỉnh phần, sắp xếp, đổi, gỡ món rồi đọc lại", async () => {
  const added = c.plannedDishDtoSchema.parse(
    await (
      await client.api("planned-dishes", "POST", {
        clientCommandId: commandId(),
        dishId: "dish_seed_thit_kho",
      })
    ).json(),
  );
  expect((await getQueue()).items.at(-1)).toEqual(added);
  const patch = {
    clientCommandId: commandId(2),
    expectedVersion: added.version,
    servings: 5,
  };
  const patched = c.plannedDishQueueSchema.parse(
    await (
      await client.api(`planned-dishes/${added.id}`, "PATCH", patch)
    ).json(),
  );
  expect(patched.items.at(-1)?.servings).toBe(5);
  expect(await getQueue()).toEqual(patched);
  const reorder = {
    clientCommandId: commandId(3),
    expectedQueueVersion: patched.queueVersion,
    orderedPlannedDishIds: patched.items.map((item) => item.id).reverse(),
  };
  const reordered = c.plannedDishQueueSchema.parse(
    await (await client.api("planned-dishes/reorder", "PUT", reorder)).json(),
  );
  expect(reordered.items.map((item) => item.id)).toEqual(
    reorder.orderedPlannedDishIds,
  );
  expect(await getQueue()).toEqual(reordered);
  const first = reordered.items[0]!;
  const swap = {
    clientCommandId: commandId(4),
    expectedVersion: first.version,
    replacementDishId: "dish_seed_ca_chien",
  };
  const swapped = c.swapPlannedDishResponseSchema.parse(
    await (
      await client.api(`planned-dishes/${first.id}/swap`, "POST", swap)
    ).json(),
  );
  expect(swapped.swappedOut.status).toBe("SWAPPED");
  expect((await getQueue()).items[0]).toEqual(swapped.replacement);
  expect(
    await (
      await client.api(`planned-dishes/${first.id}/swap`, "POST", swap)
    ).json(),
  ).toEqual(swapped);
  const removePath = `planned-dishes/${swapped.replacement.id}?expectedVersion=${swapped.replacement.version}`;
  const headers = { "x-client-command-id": commandId(5) };
  const removed = c.plannedDishQueueSchema.parse(
    await (await client.api(removePath, "DELETE", undefined, headers)).json(),
  );
  expect(removed.items.some((item) => item.id === swapped.replacement.id)).toBe(
    false,
  );
  expect(await getQueue()).toEqual(removed);
  expect(
    await (await client.api(removePath, "DELETE", undefined, headers)).json(),
  ).toEqual(removed);
});

it("xung đột version có details đúng contracts và không đổi dữ liệu", async () => {
  const before = await getQueue();
  const response = await client.api(`planned-dishes/${PLANNED_ID_1}`, "PATCH", {
    clientCommandId: commandId(),
    expectedVersion: 99,
    servings: 4,
  });
  expect(response.status).toBe(409);
  const failure = c.procurementErrorResponseSchema.parse(
    await response.json(),
  ).error;
  expect(failure.code).toBe("ERR_STALE_PLANNED_DISH_VERSION");
  if (failure.code === "ERR_STALE_PLANNED_DISH_VERSION")
    expect(failure.details?.currentPlannedDish.id).toBe(PLANNED_ID_1);
  const reorder = await client.api("planned-dishes/reorder", "PUT", {
    clientCommandId: commandId(2),
    expectedQueueVersion: 99,
    orderedPlannedDishIds: [PLANNED_ID_2, PLANNED_ID_1],
  });
  expect(reorder.status).toBe(409);
  const stale = c.procurementErrorResponseSchema.parse(
    await reorder.json(),
  ).error;
  if (stale.code === "ERR_STALE_QUEUE_VERSION")
    expect(stale.details?.currentQueueVersion).toBe(before.queueVersion);
  else throw new Error("Thiếu lỗi queueVersion");
  expect(await getQueue()).toEqual(before);
});

it("giới hạn 7 món và không thực thi lại lệnh thêm", async () => {
  const body = { clientCommandId: commandId(), dishId: "dish_seed_thit_kho" };
  const first = await (await client.api("planned-dishes", "POST", body)).json();
  expect(
    await (await client.api("planned-dishes", "POST", body)).json(),
  ).toEqual(first);
  expect((await getQueue()).items).toHaveLength(3);
  for (let index = 2; index <= 5; index++)
    expect(
      (
        await client.api("planned-dishes", "POST", {
          ...body,
          clientCommandId: commandId(index),
        })
      ).status,
    ).toBe(200);
  const full = await client.api("planned-dishes", "POST", {
    ...body,
    clientCommandId: commandId(6),
  });
  expect(full.status).toBe(422);
  expect(
    c.procurementErrorResponseSchema.parse(await full.json()).error.code,
  ).toBe("ERR_PLANNED_QUEUE_FULL");
  expect((await getQueue()).items).toHaveLength(7);
});

it("request sai và reorder trùng id không làm đổi hàng đợi", async () => {
  const before = await getQueue();
  expect(
    (await client.api(`planned-dishes/${PLANNED_ID_1}`, "DELETE")).status,
  ).toBe(400);
  const response = await client.api("planned-dishes/reorder", "PUT", {
    clientCommandId: commandId(),
    expectedQueueVersion: before.queueVersion,
    orderedPlannedDishIds: [PLANNED_ID_1, PLANNED_ID_1],
  });
  expect(
    c.procurementErrorResponseSchema.parse(await response.json()).error.code,
  ).toBe("ERR_INVALID_REORDER_PAYLOAD");
  expect(await getQueue()).toEqual(before);
});
