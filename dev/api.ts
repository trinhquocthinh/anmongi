import { capture, mockIdentity } from "./captureRoutes";
import { shoppingList, shoppingWrite } from "./shoppingRoutes";
import * as c from "@trinhquocthinh/contracts";
import { checkIn, defrost, preview } from "./checkInRoutes";
import { MockError } from "./errors";
import {
  createLot,
  createLotBatch,
  pantryList,
  getUseSoon,
} from "./pantryRoutes";
import { profileWrite } from "./profileRoutes";
import { queueWrite } from "./queueRoutes";
import { dishList, type MockState } from "./state";
import { suggestions, swapCandidates } from "./suggestions";

function read(state: MockState, parts: string[], url: URL): unknown {
  const key = parts.join("/");
  switch (key) {
    case "shopping-items":
      return shoppingList(state);
    case "status":
      return c.kitchenStatusDtoSchema.parse({
        hasKitchenProfile: state.profile.profile !== null,
        householdStatus: "ACTIVE",
        gateV1Level: 0,
        plannedDishCount: state.queue.items.length,
        openDefrostReminder: state.queue.openDefrostReminder,
      });
    case "profile":
      return c.kitchenProfileResponseSchema.parse(state.profile);
    case "member-preferences":
      return c.memberPreferencesResponseSchema.parse({
        members: state.members,
      });
    case "dishes":
      return c.dishListResponseSchema.parse(dishList(state));
    case "pantry-lots":
      return pantryList(state, url);
    case "use-soon":
      return getUseSoon(state);
    case "planned-dishes":
      return c.plannedDishQueueSchema.parse(state.queue);
    case "defrost-reminder":
      return c.defrostReminderResponseSchema.parse({
        reminder: state.queue.openDefrostReminder,
      });
    case "suggestions":
      return suggestions(state, url);
  }
  if (parts[0] === "planned-dishes" && parts.length === 3) {
    if (parts[2] === "check-in-preview") return preview(state, parts[1] ?? "");
    if (parts[2] === "swap-candidates")
      return swapCandidates(state, parts[1] ?? "", url);
  }
}

function write(
  state: MockState,
  method: string,
  parts: string[],
  body: unknown,
  url: URL,
  headers: Record<string, unknown>,
): unknown {
  const shopping = shoppingWrite(state, method, parts, body, headers);
  if (shopping !== undefined) return shopping;
  if (method === "PUT") {
    const result = profileWrite(state, parts, body);
    if (result !== undefined) return result;
  }
  if (method === "POST") {
    if (parts.join("/") === "pantry-lots/batch")
      return createLotBatch(state, body);
    if (parts.join("/") === "pantry-lots") return createLot(state, body);
    if (parts.length === 3) {
      if (parts[0] === "planned-dishes" && parts[2] === "check-in")
        return checkIn(state, parts[1] ?? "", body);
      if (parts[0] === "defrost-reminders" && parts[2] === "done")
        return defrost(state, parts[1] ?? "", body);
    }
  }
  if (parts[0] === "planned-dishes")
    return queueWrite(state, method, parts, body, url, headers);
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return JSON.stringify(
      Object.fromEntries(
        Object.entries(value)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, item]) => [key, canonical(item)]),
      ),
    );
  return JSON.stringify(value) ?? "";
}

export function handleApi(
  state: MockState,
  method: string,
  url: URL,
  body: unknown,
  headers: Record<string, unknown>,
) {
  if (method === "GET" && url.pathname === "/api/v1/me") return mockIdentity();
  if (method === "POST" && url.pathname === "/api/v1/capture-commands")
    return capture(state, body, handleApi);
  const parts = url.pathname.replace(/^\/api\/v1\/kitchen\/?/, "").split("/");
  const command =
    body && typeof body === "object" && "clientCommandId" in body
      ? body.clientCommandId
      : headers["x-client-command-id"];
  const query = [...url.searchParams.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const signature = canonical([method, url.pathname, query, body]);
  const saved =
    typeof command === "string" ? state.commands.get(command) : undefined;
  if (saved) {
    if (saved.signature !== signature)
      throw new MockError("ERR_COMMAND_ID_CONFLICT");
    return structuredClone(saved.body);
  }
  const result = url.pathname.startsWith("/api/v1/kitchen/")
    ? method === "GET"
      ? read(state, parts, url)
      : write(state, method, parts, body, url, headers)
    : undefined;
  if (result === undefined) {
    console.warn(`[anmongi mock] Chưa hỗ trợ ${method} ${url.pathname}`);
    throw new MockError("ERR_NOT_FOUND");
  }
  if (typeof command === "string")
    state.commands.set(command, { signature, body: structuredClone(result) });
  return result;
}
