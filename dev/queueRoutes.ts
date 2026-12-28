import * as c from "@trinhquocthinh/contracts";
import { MockError, parse, servings } from "./errors";
import { findPlanned, finishPlanned, makePlanned, refreshQueue } from "./queue";
import type { MockState } from "./state";

export function queueWrite(
  state: MockState,
  method: string,
  parts: string[],
  body: unknown,
  url: URL,
  headers: Record<string, unknown>,
): unknown {
  const id = parts[1] ?? "";
  if (method === "POST" && parts.length === 1) {
    const input = parse(c.addPlannedDishRequestSchema, body);
    if (state.queue.items.length >= 7)
      throw new MockError("ERR_PLANNED_QUEUE_FULL");
    const dish = makePlanned(state, input.dishId, input.servings);
    state.queue.items.push(dish);
    refreshQueue(state);
    return c.plannedDishDtoSchema.parse(dish);
  }
  if (method === "PUT" && id === "reorder" && parts.length === 2)
    return reorder(state, body);
  if (method === "PATCH" && parts.length === 2) {
    const input = parse(c.patchPlannedDishRequestSchema, body);
    const dish = findPlanned(state, id, input.expectedVersion);
    dish.servings = servings(input.servings);
    dish.version++;
    dish.updatedAt = new Date().toISOString();
    return c.plannedDishQueueSchema.parse(refreshQueue(state));
  }
  if (method === "DELETE" && parts.length === 2) {
    const input = parse(
      c.removePlannedDishQuerySchema,
      Object.fromEntries(url.searchParams),
    );
    parse(c.removePlannedDishHeaderSchema, headers);
    finishPlanned(
      state,
      findPlanned(state, id, input.expectedVersion),
      "REMOVED",
    );
    return c.plannedDishQueueSchema.parse(refreshQueue(state));
  }
  if (method === "POST" && parts[2] === "swap" && parts.length === 3)
    return swap(state, id, body);
  return undefined;
}

function reorder(state: MockState, body: unknown) {
  const input = parse(c.reorderPlannedDishesRequestSchema, body);
  if (input.expectedQueueVersion !== state.queue.queueVersion) {
    throw new MockError("ERR_STALE_QUEUE_VERSION", {
      currentQueueVersion: state.queue.queueVersion,
    });
  }
  const ids = input.orderedPlannedDishIds;
  if (
    ids.length !== state.queue.items.length ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !state.queue.items.some((dish) => dish.id === id))
  ) {
    throw new MockError("ERR_INVALID_REORDER_PAYLOAD");
  }
  state.queue.items = ids.map((id) => findPlanned(state, id));
  return c.plannedDishQueueSchema.parse(refreshQueue(state));
}

function swap(state: MockState, id: string, body: unknown) {
  const input = parse(c.swapPlannedDishRequestSchema, body);
  const dish = findPlanned(state, id, input.expectedVersion);
  const replacement = makePlanned(
    state,
    input.replacementDishId,
    input.servings ?? dish.servings,
  );
  const position = state.queue.items.indexOf(dish);
  finishPlanned(state, dish, "SWAPPED");
  state.queue.items.splice(position, 0, replacement);
  refreshQueue(state);
  return c.swapPlannedDishResponseSchema.parse({
    swappedOut: dish,
    replacement,
    openDefrostReminder: state.queue.openDefrostReminder,
  });
}
