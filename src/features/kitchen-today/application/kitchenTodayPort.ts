import type {
  DefrostReminderResponse,
  MarkDefrostDoneRequest,
  MarkDefrostDoneResponse,
  PlannedDishQueueDto,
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
}
