import type {
  DishListResponse,
  KitchenProfileResponse,
  MemberPreferenceDto,
  PutMemberPreferenceInput,
  UpsertKitchenProfileInput,
} from "@trinhquocthinh/contracts";

interface MemberPreferencesList {
  members: MemberPreferenceDto[];
}

export const KITCHEN_PROFILE_QUERY_KEY = ["kitchen", "profile"] as const;
export const KITCHEN_MEMBER_PREFS_QUERY_KEY = [
  "kitchen",
  "member-preferences",
] as const;
export const KITCHEN_DISHES_QUERY_KEY = ["kitchen", "dishes"] as const;

export interface KitchenProfileApi {
  getProfile(signal?: AbortSignal): Promise<KitchenProfileResponse>;
  putProfile(body: UpsertKitchenProfileInput): Promise<KitchenProfileResponse>;
  getMemberPreferences(signal?: AbortSignal): Promise<MemberPreferencesList>;
  putMemberPreference(
    memberId: string,
    body: PutMemberPreferenceInput,
  ): Promise<MemberPreferenceDto>;
  getDishes(signal?: AbortSignal): Promise<DishListResponse>;
}
