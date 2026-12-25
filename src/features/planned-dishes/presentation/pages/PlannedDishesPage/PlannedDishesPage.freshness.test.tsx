import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonResponse,
  makeDish,
  makeQueue,
  makeSuggestionItem,
  makeSuggestionResponse,
  renderPlannedDishesPage,
} from "../../../../../../test/plannedDishesTestHelpers";

describe("PlannedDishesPage — Gợi ý luôn mới khi mở lại màn", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mở lại màn khi dữ liệu gợi ý còn hạn vẫn tải lại, vì mục không ăn hoặc tủ bếp có thể vừa đổi", async () => {
    let dishName = "Cá kho tộ";
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
        return jsonResponse(200, makeQueue());
      }
      return jsonResponse(
        200,
        makeSuggestionResponse({
          items: [makeSuggestionItem({ dish: makeDish({ name: dishName }) })],
        }),
      );
    });
    const { router, queryClient } = renderPlannedDishesPage(fetchMock);
    queryClient.setDefaultOptions({
      queries: { retry: false, staleTime: 30_000 },
    });
    expect(await screen.findByText("Cá kho tộ")).toBeInTheDocument();

    await act(() => router.navigate("/check-in/tam"));
    expect(screen.getByText("Check-in tạm")).toBeInTheDocument();
    dishName = "Rau muống xào";
    await act(() => router.navigate("/planned-dishes"));

    expect(await screen.findByText("Rau muống xào")).toBeInTheDocument();
    expect(screen.queryByText("Cá kho tộ")).not.toBeInTheDocument();
  });
});
