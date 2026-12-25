import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import {
  DefrostReminderCard,
  type DefrostReminderCardProps,
} from "../src/features/kitchen-today/presentation/components/DefrostReminderCard";
import { NetworkError } from "../src/shared/api/NetworkError";
import ui from "../src/shared/styles/kitchenUi.module.css";
import { makeDefrostReminder } from "./kitchenTodayTestHelpers";

function renderCard(overrides: Partial<DefrostReminderCardProps> = {}) {
  const props: DefrostReminderCardProps = {
    reminder: makeDefrostReminder(),
    isSubmitting: false,
    error: null,
    canRetry: false,
    onMarkDone: vi.fn(),
    onRetry: vi.fn(),
    ...overrides,
  };
  render(
    <MemoryRouter>
      <DefrostReminderCard {...props} />
    </MemoryRouter>,
  );
  return props;
}

describe("DefrostReminderCard", () => {
  it("hiện câu nhắc một nguyên liệu, đúng một nút chính, link phụ /planned-dishes và không có lựa chọn false", () => {
    renderCard({
      reminder: makeDefrostReminder({
        plannedDishName: "Cá kho tộ",
        frozenIngredientLabels: ["Cá lóc"],
      }),
    });

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Cá kho tộ · Lấy Cá lóc từ ngăn đông xuống ngăn mát",
      }),
    ).toBeInTheDocument();

    const primaryBtn = screen.getByRole("button", {
      name: "Đã lấy ra rã đông",
    });
    expect(primaryBtn).toHaveClass(ui.primaryButton!);
    expect(primaryBtn).not.toBeDisabled();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();

    const secondaryLink = screen.getByRole("link", {
      name: "Kéo món khác lên nấu trước",
    });
    expect(secondaryLink).toHaveAttribute("href", "/planned-dishes");
    expect(secondaryLink).toHaveClass(ui.secondaryControl!);
  });

  it("nối nhiều nguyên liệu bằng dấu phẩy và giữ nhãn khi đang gửi bằng aria-disabled", () => {
    renderCard({
      reminder: makeDefrostReminder({
        plannedDishName: "Lẩu hải sản",
        frozenIngredientLabels: ["Tôm sú", "Mực ống", "Cá hồi"],
      }),
      isSubmitting: true,
    });

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Lẩu hải sản · Lấy Tôm sú, Mực ống, Cá hồi từ ngăn đông xuống ngăn mát",
      }),
    ).toBeInTheDocument();

    const primaryBtn = screen.getByRole("button", {
      name: "Đã lấy ra rã đông",
    });
    expect(primaryBtn).toHaveAttribute("aria-disabled", "true");
    expect(primaryBtn).not.toBeDisabled();
  });

  it("hiện thông báo lỗi trong thẻ và gọi onRetry khi bấm Thử lại", async () => {
    const user = userEvent.setup();
    const { onRetry } = renderCard({
      error: new NetworkError("offline"),
      canRetry: true,
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Bạn đang mất kết nối. Dữ liệu trên máy vẫn được giữ.",
    );
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
