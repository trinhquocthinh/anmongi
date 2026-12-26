import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonResponse,
  makeDish,
  makePlannedDish,
  makeQueue,
  makeRect,
  makeSuggestionItem,
  makeSuggestionResponse,
  PLANNED_ID_1,
  PLANNED_ID_2,
  renderPlannedDishesPage,
  TEST_REQUEST_ID,
} from "../../../../../../test/plannedDishesTestHelpers";

const TWO_ITEMS = [
  makePlannedDish({ id: PLANNED_ID_1, sortOrder: 1 }),
  makePlannedDish({
    id: PLANNED_ID_2,
    dishId: "dish_seed_canh_chua",
    dishSnapshot: {
      name: "Canh chua",
      role: "SIDE_SOUP_VEG",
      mainIngredients: [],
      subIngredients: [],
    },
    sortOrder: 2,
  }),
];

describe("PlannedDishesPage — Kéo thả an toàn và giữ focus", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("bỏ qua kéo chuột phải (button !== 0), kéo thả hợp lệ gọi reorder và hủy nếu món biến mất lúc thả", async () => {
    const reorderBodies: Array<Record<string, unknown>> = [];
    let queue = makeQueue({ queueVersion: 1, items: TWO_ITEMS });
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PUT") {
        reorderBodies.push(
          JSON.parse(String(init.body)) as Record<string, unknown>,
        );
        return jsonResponse(200, { ...queue, queueVersion: 2 });
      }
      return url.startsWith("/api/v1/kitchen/planned-dishes")
        ? jsonResponse(200, queue)
        : jsonResponse(200, makeSuggestionResponse());
    });

    const { queryClient } = renderPlannedDishesPage(fetchMock);
    await screen.findByText("Canh chua");
    const items = screen.getAllByRole("listitem");
    vi.spyOn(items[0]!, "getBoundingClientRect").mockReturnValue(makeRect(0));
    vi.spyOn(items[1]!, "getBoundingClientRect").mockReturnValue(makeRect(70));
    const handle = items[1]!.querySelector("[data-drag-handle]")!;

    fireEvent.pointerDown(handle, { pointerId: 1, button: 2, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 1, clientY: 10 });
    fireEvent.pointerUp(window, { pointerId: 1, clientY: 10 });
    expect(reorderBodies).toHaveLength(0);

    fireEvent.pointerDown(handle, { pointerId: 2, button: 0, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 2, clientY: 10 });
    fireEvent.pointerUp(window, { pointerId: 2, clientY: 10 });
    await waitFor(() => expect(reorderBodies).toHaveLength(1));
    expect(reorderBodies[0]?.orderedPlannedDishIds).toEqual([
      PLANNED_ID_2,
      PLANNED_ID_1,
    ]);

    fireEvent.pointerDown(handle, { pointerId: 3, button: 0, clientY: 100 });
    queue = makeQueue({ queueVersion: 3, items: [TWO_ITEMS[0]!] });
    await queryClient.invalidateQueries({
      queryKey: ["kitchen", "planned-dishes"],
    });
    await waitFor(() =>
      expect(screen.queryByText("Canh chua")).not.toBeInTheDocument(),
    );
    fireEvent.pointerMove(window, { pointerId: 3, clientY: 10 });
    fireEvent.pointerUp(window, { pointerId: 3, clientY: 10 });
    expect(reorderBodies).toHaveLength(1);
  });

  it("reorder thất bại phải xóa pendingFocus để lần tải lại sau không giật focus của người dùng", async () => {
    const user = userEvent.setup();
    let queue = makeQueue({ queueVersion: 1, items: TWO_ITEMS });
    let releaseRefetch: (() => void) | null = null;
    let getCount = 0;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PUT") {
        queue = makeQueue({
          queueVersion: 2,
          items: [{ ...TWO_ITEMS[0]!, servings: 5 }, TWO_ITEMS[1]!],
        });
        return jsonResponse(409, {
          error: {
            code: "ERR_STALE_QUEUE_VERSION",
            message: "Cũ",
            requestId: TEST_REQUEST_ID,
          },
        });
      }
      if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
        getCount += 1;
        if (getCount === 2) {
          await new Promise<void>((r) => {
            releaseRefetch = r;
          });
        }
        return jsonResponse(200, queue);
      }
      return jsonResponse(200, makeSuggestionResponse());
    });

    renderPlannedDishesPage(fetchMock);
    await user.click(
      await screen.findByRole("button", { name: "Đưa Canh chua lên" }),
    );
    await waitFor(() => expect(releaseRefetch).not.toBeNull());
    const otherBtn = screen.getByRole("button", {
      name: "Tăng số phần Cá kho tộ",
    });
    otherBtn.focus();
    releaseRefetch!();
    await screen.findByText("5 phần");
    expect(otherBtn).toHaveFocus();
  });

  it("focus chuyển về tiêu đề Món sắp nấu sau bấm Thử lại banner và sau Thử lại Gỡ ở hộp đối chiếu", async () => {
    const user = userEvent.setup();
    let failAdd = true;
    let staleDelete = true;
    let queue = makeQueue({ queueVersion: 1, items: [TWO_ITEMS[0]!] });

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/planned-dishes" && init?.method === "POST") {
        if (failAdd) {
          failAdd = false;
          throw new TypeError("Failed to fetch");
        }
        return jsonResponse(201, TWO_ITEMS[0]!);
      }
      if (init?.method === "DELETE") {
        if (staleDelete) {
          staleDelete = false;
          return jsonResponse(409, {
            error: {
              code: "ERR_STALE_PLANNED_DISH_VERSION",
              message: "Cũ",
              requestId: TEST_REQUEST_ID,
              details: {
                currentPlannedDish: {
                  id: PLANNED_ID_1,
                  version: 3,
                  servings: 4,
                },
              },
            },
          });
        }
        queue = makeQueue({ queueVersion: 2, items: [] });
        return jsonResponse(200, queue);
      }
      if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
        return jsonResponse(200, queue);
      }
      return jsonResponse(
        200,
        makeSuggestionResponse({
          items: [
            makeSuggestionItem({
              dish: makeDish({ id: "dish_seed_ca_kho", name: "Cá kho tộ" }),
            }),
          ],
        }),
      );
    });

    renderPlannedDishesPage(fetchMock);
    await user.click(
      await screen.findByRole("button", {
        name: "Thêm vào Món sắp nấu: Cá kho tộ",
      }),
    );
    await user.click(await screen.findByRole("button", { name: "Thử lại" }));
    const heading = screen.getByRole("heading", {
      level: 2,
      name: "Món sắp nấu",
    });
    await waitFor(() => expect(heading).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Gỡ Cá kho tộ" }));
    await screen.findByRole("dialog");
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(heading).toHaveFocus();
  });
});
