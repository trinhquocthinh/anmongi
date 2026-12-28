import type {
  CreatePantryLotBatchInput,
  CreatePantryLotBatchResponse,
  PantryLotListResponse,
  UseSoonViewDto,
} from "@trinhquocthinh/contracts";

export const PANTRY_LOTS_QUERY_KEY = ["kitchen", "pantry-lots"] as const;
export const PANTRY_USE_SOON_QUERY_KEY = ["kitchen", "use-soon"] as const;

export interface PantryLotsApi {
  getPantryLots(signal?: AbortSignal): Promise<PantryLotListResponse>;
  getUseSoon(signal?: AbortSignal): Promise<UseSoonViewDto>;
  createPantryLotBatch(
    body: CreatePantryLotBatchInput,
  ): Promise<CreatePantryLotBatchResponse>;
}
