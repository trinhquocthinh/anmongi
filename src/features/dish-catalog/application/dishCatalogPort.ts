import type {
  DishListResponse,
  KitchenProfileResponse,
  UpsertKitchenProfileInput,
} from "@trinhquocthinh/contracts";

export interface DishCatalogApi {
  getDishes(signal?: AbortSignal): Promise<DishListResponse>;
  getProfile(signal?: AbortSignal): Promise<KitchenProfileResponse>;
  putProfile(body: UpsertKitchenProfileInput): Promise<KitchenProfileResponse>;
  getOpenPantryIngredientIds?: (
    signal?: AbortSignal,
  ) => Promise<ReadonlySet<string>>;
}
