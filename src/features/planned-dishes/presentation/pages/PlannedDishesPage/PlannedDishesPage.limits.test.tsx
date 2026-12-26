import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonResponse,
  makeDish,
  makePlannedDish,
  makeQueue,
  makeSevenPlannedDishes,
  makeSuggestionItem,
  makeSuggestionResponse,
  PLANNED_ID_1,
  PLANNED_ID_2,
  renderPlannedDishesPage,
  TEST_REQUEST_ID,
} from "../../../../../../test/plannedDishesTestHelpers";

describe("PlannedDishesPage — Giới hạn 7 món, thử lại mạng và đồng bộ phiên bản", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("khóa nút Thêm khi đủ 7 món (bấm không gọi POST)", async () => {
    const user = userEvent.setup();
    let postCount = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "POST") {
        postCount += 1;
        return jsonResponse(201, makePlannedDish());
      }
      if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
        return jsonResponse(
          200,
          makeQueue({ items: makeSevenPlannedDishes() }),
        );
      }
      return jsonResponse(
        200,
        makeSuggestionResponse({
          items: [
            makeSuggestionItem({
              dish: makeDish({ id: "dish_seed_bo", name: "Bò lúc lắc" }),
            }),
          ],
        }),
      );
    });

    renderPlannedDishesPage(fetchMock);
    expect(
      await screen.findByText(
        "Đã đủ 7 món. Check-in hoặc gỡ bớt 1 món để thêm món mới.",
      ),
    ).toBeInTheDocument();
    const addBtn = screen.getByRole("button", {
      name: "Thêm vào Món sắp nấu: Bò lúc lắc",
    });
    expect(addBtn).toHaveAttribute("aria-disabled", "true");
    await user.click(addBtn);
    expect(postCount).toBe(0);
  });

  it("ERR_PLANNED_QUEUE_FULL mở lại nút Thêm khi hàng đợi tải lại dưới 7 món và xóa status cũ khi lệnh sau lỗi", async () => {
    const user = userEvent.setup();
    let queue = makeQueue({
      queueVersion: 1,
      items: makeSevenPlannedDishes().slice(0, 6),
    });
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PATCH") {
        queue = makeQueue({
          queueVersion: 1,
          items: [{ ...queue.items[0]!, servings: 4 }, ...queue.items.slice(1)],
        });
        return jsonResponse(200, queue);
      }
      if (init?.method === "POST") {
        return jsonResponse(422, {
          error: {
            code: "ERR_PLANNED_QUEUE_FULL",
            message: "Đầy",
            requestId: TEST_REQUEST_ID,
          },
        });
      }
      return url.startsWith("/api/v1/kitchen/planned-dishes")
        ? jsonResponse(200, queue)
        : jsonResponse(
            200,
            makeSuggestionResponse({
              items: [
                makeSuggestionItem({
                  dish: makeDish({ id: "dish_seed_bo", name: "Bò lúc lắc" }),
                }),
              ],
            }),
          );
    });

    renderPlannedDishesPage(fetchMock);
    await user.click(
      await screen.findByRole("button", { name: "Tăng số phần Món số 1" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Đã đổi Món số 1 thành 4 phần",
    );

    const addBtn = screen.getByRole("button", {
      name: "Thêm vào Món sắp nấu: Bò lúc lắc",
    });
    await user.click(addBtn);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(addBtn).toHaveAttribute("aria-disabled", "false"),
    );
  });

  it("thêm món xong đợi hàng đợi tải lại rồi mới mở khóa nên bấm ↑ gửi đúng queueVersion mới", async () => {
    const user = userEvent.setup();
    const first = makePlannedDish({ id: PLANNED_ID_1, sortOrder: 1 });
    const second = makePlannedDish({
      id: PLANNED_ID_2,
      dishId: "dish_seed_canh_chua",
      dishSnapshot: {
        name: "Canh chua",
        role: "SIDE_SOUP_VEG",
        mainIngredients: [],
        subIngredients: [],
      },
      sortOrder: 2,
    });
    let getCount = 0;
    let releaseQueueRefresh: (() => void) | null = null;
    const reorderVersions: unknown[] = [];

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "POST") return jsonResponse(201, second);
      if (init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as {
          expectedQueueVersion: unknown;
        };
        reorderVersions.push(body.expectedQueueVersion);
        return jsonResponse(
          200,
          makeQueue({ queueVersion: 3, items: [second, first] }),
        );
      }
      if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
        getCount += 1;
        if (getCount === 1)
          return jsonResponse(
            200,
            makeQueue({ queueVersion: 1, items: [first] }),
          );
        await new Promise<void>((r) => {
          releaseQueueRefresh = r;
        });
        return jsonResponse(
          200,
          makeQueue({ queueVersion: 2, items: [first, second] }),
        );
      }
      return jsonResponse(
        200,
        makeSuggestionResponse({
          items: [
            makeSuggestionItem({
              dish: makeDish({ id: "dish_seed_canh_chua", name: "Canh chua" }),
            }),
          ],
        }),
      );
    });

    renderPlannedDishesPage(fetchMock);
    const addBtn = await screen.findByRole("button", {
      name: "Thêm vào Món sắp nấu: Canh chua",
    });
    const addClick = user.click(addBtn);
    await waitFor(() => expect(releaseQueueRefresh).not.toBeNull());
    expect(addBtn).toHaveAttribute("aria-disabled", "true");
    releaseQueueRefresh!();
    await addClick;

    await user.click(
      await screen.findByRole("button", { name: "Đưa Canh chua lên" }),
    );
    await waitFor(() => expect(reorderVersions).toEqual([2]));
  });

  it("mất mạng rồi Thử lại giữ nguyên mã + payload; bấm lần mới sinh mã khác; bấm đôi chỉ một request", async () => {
    const user = userEvent.setup();
    const postBodies: Array<Record<string, unknown>> = [];
    let attempt = 0;
    let releaseThird: (() => void) | null = null;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "POST") {
        attempt += 1;
        postBodies.push(
          JSON.parse(String(init.body)) as Record<string, unknown>,
        );
        if (attempt === 1) throw new TypeError("Failed to fetch");
        if (attempt === 3) {
          await new Promise<void>((r) => {
            releaseThird = r;
          });
        }
        return jsonResponse(201, makePlannedDish());
      }
      if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
        return jsonResponse(200, makeQueue());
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
    const addBtn = await screen.findByRole("button", {
      name: "Thêm vào Món sắp nấu: Cá kho tộ",
    });
    await user.click(addBtn);
    await user.click(await screen.findByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(postBodies).toHaveLength(2));
    expect(postBodies[1]).toEqual(postBodies[0]);

    const firstClick = user.click(addBtn);
    const secondClick = user.click(addBtn);
    await waitFor(() => expect(postBodies).toHaveLength(3));
    expect(postBodies[2]?.clientCommandId).not.toBe(
      postBodies[1]?.clientCommandId,
    );
    releaseThird!();
    await Promise.all([firstClick, secondClick]);
    expect(postBodies).toHaveLength(3);
  });
});
