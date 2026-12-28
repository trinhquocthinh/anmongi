import * as c from "@trinhquocthinh/contracts";
import { HOUSEHOLD_ID } from "../e2e/apiBaseFixtures";
import { MockError, parse, servings } from "./errors";
import type { MockState } from "./state";

export function profileWrite(
  state: MockState,
  path: string[],
  body: unknown,
): unknown {
  if (path[0] === "profile" && path.length === 1) {
    const input = parse(c.upsertKitchenProfileSchema, body);
    servings(input.defaultServings);
    if (
      input.favoriteDishIds?.some(
        (id) => !state.catalog.dishes.some((dish) => dish.id === id),
      )
    )
      throw new MockError("ERR_DISH_NOT_FOUND");
    state.profile = {
      profile: {
        householdId: HOUSEHOLD_ID,
        region: input.region,
        defaultServings: input.defaultServings,
        queueVersion: state.queue.queueVersion,
        updatedAt: new Date().toISOString(),
      },
      favoriteDishIds: input.favoriteDishIds ?? state.profile.favoriteDishIds,
    };
    return c.kitchenProfileResponseSchema.parse(state.profile);
  }
  if (path[0] === "member-preferences" && path.length === 2) {
    const input = parse(c.putMemberPreferenceSchema, body);
    const member = state.members.find((item) => item.memberId === path[1]);
    if (!member) throw new MockError("ERR_NOT_FOUND");
    const { clientCommandId: _command, ...fields } = input;
    void _command;
    if (
      input.likedIngredientIds.some((id) =>
        input.dislikedIngredientIds.includes(id),
      )
    )
      throw new MockError("ERR_PREFERENCE_CONFLICT");
    const result = c.memberPreferenceDtoSchema.safeParse({
      ...member,
      ...fields,
      updatedAt: new Date().toISOString(),
    });
    const known = [
      ...input.likedIngredientIds,
      ...input.dislikedIngredientIds,
    ].every((id) => state.catalog.ingredients.some((item) => item.id === id));
    if (!result.success || !known)
      throw new MockError("ERR_INVALID_MEMBER_PREFERENCE");
    Object.assign(member, result.data);
    return result.data;
  }
  return undefined;
}
