import { QueryClient } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  handlePlannedDishError,
  runPlannedDishCommand,
  type PlannedDishCommand,
} from "../src/features/planned-dishes/application/plannedDishCommands";
import type { PlannedDishesApi } from "../src/features/planned-dishes/application/plannedDishesPort";
import { NetworkError } from "../src/shared/api/NetworkError";
import { DEFROST_REMINDER_QUERY_KEY } from "../src/shared/constants/defrostReminderQueryKey";
import {
  createTodayFetchMock,
  jsonResponse,
  makeDefrostReminder,
  makeErrorJson,
  makePlannedDish,
  makeQueue,
  makeTestLot,
  PLANNED_ID_1,
  renderKitchenTodayPage,
} from "./kitchenTodayTestHelpers";
import { makePantryFetch, renderPantryPage } from "./pantryTestHelpers";

const REMINDER_ID_2 = "44444444-4444-4444-8444-444444444402";
const COMMAND_ID = "66666666-6666-7666-8666-666666666601";
const DEFROST_BUTTON = { name: "Đã lấy ra rã đông" };
const CHECK_IN_BUTTON = { name: "Check-in đã nấu" };

const target = {
  clientCommandId: COMMAND_ID,
  id: PLANNED_ID_1,
  dishName: "Cá kho tộ",
  expectedVersion: 1,
  fallbackServings: 3,
};
const QUEUE_COMMANDS: PlannedDishCommand[] = [
  {
    type: "add",
    clientCommandId: COMMAND_ID,
    dishId: "dish_seed_ca_kho",
    dishName: "Cá kho tộ",
    copiesBefore: 0,
  },
  { type: "remove", ...target },
  {
    type: "reorder",
    clientCommandId: COMMAND_ID,
    expectedQueueVersion: 1,
    orderedPlannedDishIds: [PLANNED_ID_1],
    dishName: "Cá kho tộ",
    newPosition: 1,
  },
];

function clientWithReminder() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(DEFROST_REMINDER_QUERY_KEY, {
    reminder: makeDefrostReminder(),
  });
  return queryClient;
}

function isReminderStale(queryClient: QueryClient) {
  return queryClient.getQueryState(DEFROST_REMINDER_QUERY_KEY)?.isInvalidated;
}

describe("KitchenTodayPage — dữ liệu cũ, tải lệch nhịp và nhắc rã đông mới", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("giữ thẻ đã tải khi cả hai lượt tải lại cùng lỗi và chỉ hiện một thông báo", async () => {
    let isDown = false;
    const { queryClient } = renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () =>
          isDown
            ? makeErrorJson(503, "ERR_UNAVAILABLE")
            : jsonResponse(200, { reminder: makeDefrostReminder() }),
        onQueue: () =>
          isDown
            ? makeErrorJson(503, "ERR_UNAVAILABLE")
            : jsonResponse(200, makeQueue({ items: [makePlannedDish()] })),
      }),
    );
    await screen.findByRole("button", DEFROST_BUTTON);
    await screen.findByRole("button", CHECK_IN_BUTTON);

    isDown = true;
    await act(() => queryClient.invalidateQueries());

    expect(await screen.findAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("button", DEFROST_BUTTON)).toBeInTheDocument();
    expect(screen.getByRole("button", CHECK_IN_BUTTON)).toBeInTheDocument();
  });

  it("chờ biết có nhắc rã đông hay không rồi mới hiện món kế tiếp", async () => {
    let releaseReminder: (response: Response) => void = () => {};
    const { queryClient } = renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () =>
          new Promise<Response>((resolve) => {
            releaseReminder = resolve;
          }),
        onQueue: () =>
          jsonResponse(200, makeQueue({ items: [makePlannedDish()] })),
      }),
    );
    await waitFor(() =>
      expect(
        queryClient.getQueryData(["kitchen", "planned-dishes"]),
      ).toBeDefined(),
    );
    expect(screen.getByRole("status").children).toHaveLength(2);
    expect(
      screen.queryByRole("button", CHECK_IN_BUTTON),
    ).not.toBeInTheDocument();

    releaseReminder(jsonResponse(200, { reminder: null }));
    expect(
      await screen.findByRole("button", CHECK_IN_BUTTON),
    ).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("hiện ngay nhắc rã đông trong lúc hàng chờ còn tải", async () => {
    renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () =>
          jsonResponse(200, { reminder: makeDefrostReminder() }),
        onQueue: () => new Promise<Response>(() => {}),
      }),
    );
    expect(
      await screen.findByRole("button", DEFROST_BUTTON),
    ).toBeInTheDocument();
    expect(screen.getByRole("status").children).toHaveLength(1);
  });

  it("không mang lỗi của nhắc cũ sang nhắc mới", async () => {
    const user = userEvent.setup();
    const { queryClient } = renderKitchenTodayPage(
      createTodayFetchMock({
        onReminder: () =>
          jsonResponse(200, { reminder: makeDefrostReminder() }),
        onMarkDone: () => makeErrorJson(503, "ERR_UNAVAILABLE"),
      }),
    );
    await user.click(await screen.findByRole("button", DEFROST_BUTTON));
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    act(() => {
      queryClient.setQueryData(DEFROST_REMINDER_QUERY_KEY, {
        reminder: makeDefrostReminder({
          id: REMINDER_ID_2,
          plannedDishName: "Thịt kho trứng",
        }),
      });
    });
    expect(
      await screen.findByRole("heading", { name: /^Thịt kho trứng/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each(QUEUE_COMMANDS)(
    "lệnh $type hàng chờ buộc tải lại nhắc rã đông, cả khi không rõ kết quả",
    async (cmd) => {
      const api = {
        addPlannedDish: async () => undefined,
        removePlannedDish: async () => makeQueue(),
        reorderPlannedDishes: async () => makeQueue(),
      } as unknown as PlannedDishesApi;
      const afterSuccess = clientWithReminder();
      await runPlannedDishCommand(api, afterSuccess, cmd);
      expect(isReminderStale(afterSuccess)).toBe(true);

      const afterLostResponse = clientWithReminder();
      await handlePlannedDishError(
        new NetworkError("offline"),
        cmd,
        afterLostResponse,
      );
      expect(isReminderStale(afterLostResponse)).toBe(true);
    },
  );

  it("[SPEC-013] TC-155 cất thêm đồ vào tủ buộc tải lại nhắc rã đông", async () => {
    const user = userEvent.setup();
    const { queryClient } = renderPantryPage(
      makePantryFetch({
        onBatchPost: () => makeErrorJson(503, "ERR_UNAVAILABLE"),
      }),
    );
    queryClient.setQueryData(DEFROST_REMINDER_QUERY_KEY, { reminder: null });
    await user.click(
      await screen.findByRole("button", { name: "+ Cất đồ vào tủ" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Cất đồ vào tủ" });
    await user.type(
      within(dialog).getByRole("textbox", { name: "Tên món cần cất" }),
      "Cá lóc{Enter}",
    );
    await user.click(within(dialog).getByRole("button", { name: "Cất 1 món" }));
    await within(dialog).findByRole("alert");
    await waitFor(() => expect(isReminderStale(queryClient)).toBe(true));
  });

  it("hiện Sẵn sàng vào bếp khi tủ có lô STORED đủ nguyên liệu dù dải Cần dùng sớm rỗng", async () => {
    renderKitchenTodayPage(
      createTodayFetchMock({
        onQueue: () =>
          jsonResponse(
            200,
            makeQueue({ items: [makePlannedDish({ servings: 3 })] }),
          ),
        onUseSoon: () => jsonResponse(200, { items: [], overflowCount: 0 }),
        onPantryLots: () =>
          jsonResponse(200, {
            lots: [
              makeTestLot({
                ingredientId: "ing_fish",
                label: "Cá lóc",
                storageZone: "CHILLER",
                derivedStatus: "STORED",
              }),
            ],
          }),
      }),
    );

    expect(
      await screen.findByText("Chuẩn bị cho 3 phần · Sẵn sàng vào bếp"),
    ).toBeInTheDocument();
  });
});
