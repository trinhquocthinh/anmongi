import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonResponse,
  makePlannedDish,
  makeQueue,
  makeSuggestionResponse,
  PLANNED_ID_1,
  PLANNED_ID_2,
  renderPlannedDishesPage,
  TEST_REQUEST_ID,
} from "../../../../../../test/plannedDishesTestHelpers";

const UUID_V7_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("PlannedDishesPage — Hàng đợi, sửa số phần, gỡ, đổi thứ tự và thử lại", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("bấm ↑/↓ gửi hoán vị đầy đủ + expectedQueueVersion, giữ focus đúng và xử lý 409 ERR_STALE_QUEUE_VERSION", async () => {
    const user = userEvent.setup();
    const reorderBodies: Array<Record<string, unknown>> = [];
    let queue = makeQueue({
      queueVersion: 2,
      items: [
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
      ],
    });
    let staleOnce = false;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (
        url === "/api/v1/kitchen/planned-dishes/reorder" &&
        init?.method === "PUT"
      ) {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        reorderBodies.push(body);
        if (staleOnce) {
          staleOnce = false;
          queue = { ...queue, queueVersion: 5 };
          return jsonResponse(409, {
            error: {
              code: "ERR_STALE_QUEUE_VERSION",
              message: "Cũ",
              requestId: TEST_REQUEST_ID,
            },
          });
        }
        const ordered = body.orderedPlannedDishIds as string[];
        const byId = new Map(queue.items.map((item) => [item.id, item]));
        queue = {
          ...queue,
          queueVersion: queue.queueVersion + 1,
          items: ordered.map((id, idx) => ({
            ...byId.get(id)!,
            sortOrder: idx + 1,
          })),
        };
        return jsonResponse(200, queue);
      }
      return url.startsWith("/api/v1/kitchen/planned-dishes")
        ? jsonResponse(200, queue)
        : jsonResponse(200, makeSuggestionResponse());
    });

    renderPlannedDishesPage(fetchMock);
    const upBtn = await screen.findByRole("button", {
      name: "Đưa Canh chua lên",
    });
    await user.click(upBtn);

    await waitFor(() => expect(reorderBodies).toHaveLength(1));
    expect(reorderBodies[0]?.expectedQueueVersion).toBe(2);
    expect(reorderBodies[0]?.orderedPlannedDishIds).toEqual([
      PLANNED_ID_2,
      PLANNED_ID_1,
    ]);
    expect(
      await screen.findByText("Đã chuyển Canh chua đến vị trí 1"),
    ).toBeInTheDocument();
    // Canh chua đã lên vị trí 1 nên nút ↑ bị vô hiệu, focus chuyển sang nút ↓ của Canh chua
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Đưa Canh chua xuống" }),
      ).toHaveFocus(),
    );

    staleOnce = true;
    await user.click(
      screen.getByRole("button", { name: "Đưa Canh chua xuống" }),
    );
    expect(
      await screen.findByText(/vừa thay đổi trên thiết bị khác/i),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Đưa Canh chua xuống" }),
    );
    await waitFor(() => expect(reorderBodies).toHaveLength(3));
    expect(reorderBodies[2]?.expectedQueueVersion).toBe(5);
    expect(reorderBodies[2]?.clientCommandId).not.toBe(
      reorderBodies[1]?.clientCommandId,
    );
  });

  it("PATCH số phần, hiện ERR_INVALID_SERVINGS đúng chỗ và hộp đối chiếu ERR_STALE_PLANNED_DISH_VERSION", async () => {
    const user = userEvent.setup();
    const patchBodies: Array<Record<string, unknown>> = [];
    let queue = makeQueue({
      items: [makePlannedDish({ id: PLANNED_ID_1, servings: 2, version: 1 })],
    });
    let mode: "invalid" | "stale" | "ok" = "invalid";

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (
        url === `/api/v1/kitchen/planned-dishes/${PLANNED_ID_1}` &&
        init?.method === "PATCH"
      ) {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        patchBodies.push(body);
        if (mode === "invalid") {
          mode = "stale";
          return jsonResponse(422, {
            error: {
              code: "ERR_INVALID_SERVINGS",
              message: "Sai",
              requestId: TEST_REQUEST_ID,
            },
          });
        }
        if (mode === "stale") {
          mode = "ok";
          return jsonResponse(409, {
            error: {
              code: "ERR_STALE_PLANNED_DISH_VERSION",
              message: "Cũ",
              requestId: TEST_REQUEST_ID,
              details: {
                currentPlannedDish: {
                  id: PLANNED_ID_1,
                  version: 4,
                  servings: 5,
                },
              },
            },
          });
        }
        queue = makeQueue({
          items: [
            makePlannedDish({
              id: PLANNED_ID_1,
              servings: Number(body.servings),
              version: 5,
            }),
          ],
        });
        return jsonResponse(200, queue);
      }
      return url.startsWith("/api/v1/kitchen/planned-dishes")
        ? jsonResponse(200, queue)
        : jsonResponse(200, makeSuggestionResponse());
    });

    renderPlannedDishesPage(fetchMock);
    const incBtn = await screen.findByRole("button", {
      name: "Tăng số phần Cá kho tộ",
    });
    await user.click(incBtn);
    expect(
      await screen.findByText(
        "Số phần nấu phải là số nguyên lớn hơn hoặc bằng 1.",
      ),
    ).toBeInTheDocument();

    await user.click(incBtn);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/5 phần/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(patchBodies).toHaveLength(3));
    expect(patchBodies[2]?.expectedVersion).toBe(4);
    expect(patchBodies[2]?.clientCommandId).not.toBe(
      patchBodies[1]?.clientCommandId,
    );
  });

  it("DELETE gửi expectedVersion, header x-client-command-id uuid v7 và chuyển focus về tiêu đề phần A", async () => {
    const user = userEvent.setup();
    let deleteUrl = "";
    let commandHeader: string | null = null;
    let queue = makeQueue({
      items: [makePlannedDish({ id: PLANNED_ID_1, version: 3 })],
    });

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "DELETE") {
        deleteUrl = url;
        commandHeader = new Headers(init.headers).get("x-client-command-id");
        queue = makeQueue({ queueVersion: 2, items: [] });
        return jsonResponse(200, queue);
      }
      if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
        return jsonResponse(200, queue);
      }
      return jsonResponse(200, makeSuggestionResponse());
    });

    renderPlannedDishesPage(fetchMock);
    await user.click(
      await screen.findByRole("button", { name: "Gỡ Cá kho tộ" }),
    );

    await waitFor(() =>
      expect(deleteUrl).toBe(
        `/api/v1/kitchen/planned-dishes/${PLANNED_ID_1}?expectedVersion=3`,
      ),
    );
    expect(commandHeader).toMatch(UUID_V7_RE);
    expect(
      screen.getByRole("heading", { level: 2, name: "Món sắp nấu" }),
    ).toHaveFocus();
  });
});
