import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { makePlannedDish } from "../../../../../../test/plannedDishesTestHelpers";
import { PlannedDishRow } from "./index";

function renderRow(
  overrides: Partial<Parameters<typeof PlannedDishRow>[0]> = {},
) {
  const item = overrides.item ?? makePlannedDish();
  const props: Parameters<typeof PlannedDishRow>[0] = {
    item,
    index: 0,
    totalCount: 2,
    isReadOnly: false,
    isSaving: false,
    servingsError: null,
    onChangeServings: vi.fn(),
    onMoveUp: vi.fn(),
    onMoveDown: vi.fn(),
    onRemove: vi.fn(),
    ...overrides,
  };
  render(
    <MemoryRouter>
      <ol>
        <PlannedDishRow {...props} />
      </ol>
    </MemoryRouter>,
  );
  return props;
}

describe("PlannedDishRow", () => {
  it("không hiện nút Đổi món khi chưa truyền onSwap và hiện link Check-in đúng đường dẫn", () => {
    const item = makePlannedDish();
    renderRow({ item });
    expect(
      screen.queryByRole("button", { name: /Đổi món/i }),
    ).not.toBeInTheDocument();
    const checkInLink = screen.getByRole("link", {
      name: `Check-in ${item.dishSnapshot.name}`,
    });
    expect(checkInLink).toHaveAttribute("href", `/check-in/${item.id}`);
  });

  it("hiện nút Đổi món và gọi onSwap khi được truyền prop", async () => {
    const user = userEvent.setup();
    const onSwap = vi.fn();
    const item = makePlannedDish();
    renderRow({ item, onSwap });

    await user.click(
      screen.getByRole("button", { name: `Đổi món ${item.dishSnapshot.name}` }),
    );
    expect(onSwap).toHaveBeenCalledWith(item);
  });

  it("nút giảm số phần khi còn 1 dùng aria-disabled thay vì disabled để không mất focus và chặn handler", async () => {
    const user = userEvent.setup();
    const onChangeServings = vi.fn();
    const item = makePlannedDish({ servings: 1 });
    renderRow({ item, onChangeServings });

    const decBtn = screen.getByRole("button", {
      name: `Giảm số phần ${item.dishSnapshot.name}`,
    });
    expect(decBtn).not.toBeDisabled();
    expect(decBtn).toHaveAttribute("aria-disabled", "true");
    await user.click(decBtn);
    expect(onChangeServings).not.toHaveBeenCalled();
  });
});
