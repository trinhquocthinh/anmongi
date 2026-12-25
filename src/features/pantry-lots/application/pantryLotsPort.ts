import type {
  CreatePantryLotInput,
  DishListResponse,
  PantryLotDto,
  PantryLotListResponse,
  UseSoonViewDto,
} from "@trinhquocthinh/contracts";

export const PANTRY_LOTS_QUERY_KEY = ["kitchen", "pantry-lots"] as const;
export const PANTRY_USE_SOON_QUERY_KEY = ["kitchen", "use-soon"] as const;

export interface PantryLotsApi {
  getPantryLots(signal?: AbortSignal): Promise<PantryLotListResponse>;
  getUseSoon(signal?: AbortSignal): Promise<UseSoonViewDto>;
  createPantryLot(body: CreatePantryLotInput): Promise<PantryLotDto>;
  getDishes(signal?: AbortSignal): Promise<DishListResponse>;
}
