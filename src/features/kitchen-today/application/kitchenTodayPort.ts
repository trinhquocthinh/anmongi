import type {
  AddPlannedDishRequest,
  DefrostReminderResponse,
  DishRole,
  MarkDefrostDoneRequest,
  MarkDefrostDoneResponse,
  PantryLotListResponse,
  PlannedDishDto,
  PlannedDishQueueDto,
  ReorderPlannedDishesRequest,
  SuggestionResponse,
  UseSoonViewDto,
} from "@trinhquocthinh/contracts";

export interface KitchenTodayApi {
  getDefrostReminder(signal?: AbortSignal): Promise<DefrostReminderResponse>;
  markDefrostDone(
    reminderId: string,
    body: MarkDefrostDoneRequest,
  ): Promise<MarkDefrostDoneResponse>;
  getQueue(signal?: AbortSignal): Promise<PlannedDishQueueDto>;
  getUseSoon(signal?: AbortSignal): Promise<UseSoonViewDto>;
  getPantryLots(signal?: AbortSignal): Promise<PantryLotListResponse>;
  getSuggestions(
    params: { role?: DishRole; includeDisliked: boolean },
    signal?: AbortSignal,
  ): Promise<SuggestionResponse>;
  reorderPlannedDishes(
    body: ReorderPlannedDishesRequest,
  ): Promise<PlannedDishQueueDto>;
  addPlannedDish(body: AddPlannedDishRequest): Promise<PlannedDishDto>;
}
