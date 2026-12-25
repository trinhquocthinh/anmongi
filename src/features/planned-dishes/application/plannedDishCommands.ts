import type { PlannedDishQueueDto } from "@trinhquocthinh/contracts";
import type { QueryClient } from "@tanstack/react-query";
import { KITCHEN_DISHES_QUERY_KEY } from "../../../shared/constants/kitchenDishesQueryKey";
import { KITCHEN_STATUS_QUERY_KEY } from "../../../shared/constants/kitchenStatusQueryKey";
import {
  isCommandIdRejected,
  readErrorCode,
} from "../../../shared/utils/errors/commandErrors";
import { getErrorMessage } from "../../../shared/utils/errors/getErrorMessage";
import {
  isRetryableTransportError,
  parsePlannedDishConflict,
  type ParsedPlannedDishConflict,
} from "../domain/plannedDishConflict";
import {
  PLANNED_DISHES_QUERY_KEY,
  SUGGESTIONS_QUERY_KEY_PREFIX,
  type PlannedDishesApi,
} from "./plannedDishesPort";

export type PlannedDishCommand =
  | {
      type: "add";
      clientCommandId: string;
      dishId: string;
      dishName: string;
    }
  | {
      type: "servings";
      clientCommandId: string;
      id: string;
      dishName: string;
      expectedVersion: number;
      servings: number;
      fallbackServings: number;
    }
  | {
      type: "reorder";
      clientCommandId: string;
      expectedQueueVersion: number;
      orderedPlannedDishIds: string[];
      dishName: string;
      newPosition: number;
    }
  | {
      type: "remove";
      clientCommandId: string;
      id: string;
      dishName: string;
      expectedVersion: number;
      fallbackServings: number;
    };

export interface PlannedDishConflictState {
  currentPlannedDish: ParsedPlannedDishConflict;
  fallbackDishName: string;
  fallbackServings: number;
  intendedAction:
    | { type: "servings"; id: string; dishName: string; servings: number }
    | { type: "remove"; id: string; dishName: string };
}

export interface CommandErrorEffects {
  retryable: boolean;
  bannerMessage: string | null;
  suggestionMessage: string | null;
  servingsError: { dishId: string; message: string } | null;
  conflict: PlannedDishConflictState | null;
}

export async function runPlannedDishCommand(
  api: PlannedDishesApi,
  queryClient: QueryClient,
  cmd: PlannedDishCommand,
): Promise<string> {
  if (cmd.type === "add") {
    await api.addPlannedDish({
      clientCommandId: cmd.clientCommandId,
      dishId: cmd.dishId,
    });
    await queryClient.cancelQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
    await queryClient.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: KITCHEN_STATUS_QUERY_KEY });
    return `Đã thêm ${cmd.dishName} vào Món sắp nấu`;
  }

  let updatedQueue: PlannedDishQueueDto;
  let statusText: string;

  if (cmd.type === "servings") {
    updatedQueue = await api.patchPlannedDish(cmd.id, {
      clientCommandId: cmd.clientCommandId,
      expectedVersion: cmd.expectedVersion,
      servings: cmd.servings,
    });
    statusText = `Đã đổi ${cmd.dishName} thành ${cmd.servings} phần`;
  } else if (cmd.type === "reorder") {
    updatedQueue = await api.reorderPlannedDishes({
      clientCommandId: cmd.clientCommandId,
      expectedQueueVersion: cmd.expectedQueueVersion,
      orderedPlannedDishIds: cmd.orderedPlannedDishIds,
    });
    statusText = `Đã chuyển ${cmd.dishName} đến vị trí ${cmd.newPosition}`;
  } else {
    updatedQueue = await api.removePlannedDish(cmd.id, {
      expectedVersion: cmd.expectedVersion,
      clientCommandId: cmd.clientCommandId,
    });
    void queryClient.invalidateQueries({ queryKey: KITCHEN_STATUS_QUERY_KEY });
    statusText = `Đã gỡ ${cmd.dishName}`;
  }

  await queryClient.cancelQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
  queryClient.setQueryData<PlannedDishQueueDto>(
    PLANNED_DISHES_QUERY_KEY,
    updatedQueue,
  );
  return statusText;
}

function buildConflictState(
  cmd: PlannedDishCommand,
  parsed: ParsedPlannedDishConflict,
): PlannedDishConflictState | null {
  if (cmd.type === "servings") {
    return {
      currentPlannedDish: parsed,
      fallbackDishName: cmd.dishName,
      fallbackServings: cmd.fallbackServings,
      intendedAction: {
        type: "servings",
        id: cmd.id,
        dishName: cmd.dishName,
        servings: cmd.servings,
      },
    };
  }
  if (cmd.type === "remove") {
    return {
      currentPlannedDish: parsed,
      fallbackDishName: cmd.dishName,
      fallbackServings: cmd.fallbackServings,
      intendedAction: { type: "remove", id: cmd.id, dishName: cmd.dishName },
    };
  }
  return null;
}

export function buildRetryConflictCommand(
  conflict: PlannedDishConflictState,
  clientCommandId: string,
): PlannedDishCommand {
  const { currentPlannedDish, intendedAction, fallbackServings } = conflict;
  const latestServings = currentPlannedDish.servings ?? fallbackServings;
  if (intendedAction.type === "servings") {
    return {
      type: "servings",
      clientCommandId,
      id: intendedAction.id,
      dishName: intendedAction.dishName,
      expectedVersion: currentPlannedDish.version,
      servings: intendedAction.servings,
      fallbackServings: latestServings,
    };
  }
  return {
    type: "remove",
    clientCommandId,
    id: intendedAction.id,
    dishName: intendedAction.dishName,
    expectedVersion: currentPlannedDish.version,
    fallbackServings: latestServings,
  };
}

export async function handlePlannedDishError(
  error: unknown,
  cmd: PlannedDishCommand,
  queryClient: QueryClient,
): Promise<CommandErrorEffects> {
  await queryClient.cancelQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });
  void queryClient.invalidateQueries({ queryKey: PLANNED_DISHES_QUERY_KEY });

  const code = readErrorCode(error);
  const message = getErrorMessage(error);
  const empty: CommandErrorEffects = {
    retryable: false,
    bannerMessage: null,
    suggestionMessage: null,
    servingsError: null,
    conflict: null,
  };

  if (code === "ERR_INVALID_SERVINGS" && cmd.type === "servings") {
    return { ...empty, servingsError: { dishId: cmd.id, message } };
  }
  if (code === "ERR_DISH_NOT_FOUND") {
    void queryClient.invalidateQueries({
      queryKey: SUGGESTIONS_QUERY_KEY_PREFIX,
    });
    void queryClient.invalidateQueries({ queryKey: KITCHEN_DISHES_QUERY_KEY });
    return { ...empty, suggestionMessage: message };
  }
  if (code === "ERR_PLANNED_QUEUE_FULL") {
    return { ...empty, bannerMessage: message };
  }
  if (code === "ERR_STALE_PLANNED_DISH_VERSION") {
    const parsed = parsePlannedDishConflict(error);
    const conflict = parsed ? buildConflictState(cmd, parsed) : null;
    return conflict
      ? { ...empty, conflict }
      : { ...empty, bannerMessage: message };
  }
  const retryable =
    isRetryableTransportError(error) && !isCommandIdRejected(error);
  return { ...empty, retryable, bannerMessage: message };
}
