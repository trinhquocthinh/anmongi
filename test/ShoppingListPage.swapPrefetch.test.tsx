import { onlineManager } from "@tanstack/react-query";
import { act, cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { buildSwapCandidatesQueryKey } from "../src/features/planned-dishes/application/plannedDishesPort";
import {
  createSwapFetchMock,
  makePlannedDish,
  renderPlannedDishesPage,
} from "./plannedDishesTestHelpers";
import { emptyShopping, item, renderShopping } from "./shoppingUiTestHelpers";

const clients: { clear: () => void }[] = [];
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  onlineManager.setOnline(true);
});

it("Đi chợ: vào trang online rồi mở đổi món lần đầu offline vẫn chọn được món", async () => {
  const user = userEvent.setup();
  const dish = makePlannedDish();
  const view = renderShopping({
    data: {
      ...emptyShopping,
      toBuy: [
        item({
          sourceRefs: [
            {
              kind: "PLANNED_DISH",
              plannedDishId: dish.id,
              dishName: dish.dishSnapshot.name,
              servings: 3,
              isMainIngredient: true,
            },
          ],
        }),
      ],
    },
  });
  clients.push(view.client);
  const key = buildSwapCandidatesQueryKey(dish.id, null, false);
  await waitFor(() => expect(view.client.getQueryData(key)).toBeDefined());
  act(() => onlineManager.setOnline(false));
  await user.click(await screen.findByRole("button", { name: "Đổi món" }));
  await user.click(
    await screen.findByRole("button", { name: "Cá chiên giòn" }),
  );
  expect(
    screen.getByRole("button", { name: "Đổi sang món này" }),
  ).toHaveAttribute("aria-disabled", "false");
  const query = view.client.getQueryCache().find({ queryKey: key });
  expect(query?.gcTime).toBe(24 * 60 * 60 * 1000);
  act(() => onlineManager.setOnline(true));
  await waitFor(() =>
    expect(
      view.fetchMock.mock.calls.filter(([path]) =>
        String(path).includes(`/planned-dishes/${dish.id}/swap-candidates`),
      ),
    ).toHaveLength(2),
  );
});

it("Món sắp nấu: mở bảng offline chưa có cache thì báo trạng thái, reconnect tự hiện món", async () => {
  const user = userEvent.setup();
  const { queryClient } = renderPlannedDishesPage(createSwapFetchMock({}));
  clients.push(queryClient);
  const open = await screen.findByRole("button", {
    name: "Đổi món Cá kho tộ",
  });
  act(() => onlineManager.setOnline(false));
  await user.click(open);
  expect(
    await screen.findByText(
      "Đang mất mạng nên chưa tải được món thay thế. Có mạng lại, danh sách sẽ tự hiện.",
    ),
  ).toHaveAttribute("role", "status");
  expect(
    screen.queryByRole("status", { name: "Đang tải món thay thế" }),
  ).not.toBeInTheDocument();
  act(() => onlineManager.setOnline(true));
  expect(
    await screen.findByRole("button", { name: "Cá chiên giòn" }),
  ).toBeInTheDocument();
});
