import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  createSwapFetchMock,
  renderPlannedDishesPage,
} from "../../../../../../test/plannedDishesTestHelpers";

describe("PlannedDishesPage — tiêu điểm khay di động", () => {
  it.each(["Đóng", "Escape"])(
    "mở khay đưa focus vào tiêu đề, %s trả về nút khay",
    async (closeAction) => {
      const user = userEvent.setup();
      renderPlannedDishesPage(createSwapFetchMock({}));
      const tray = await screen.findByRole("button", {
        name: /1 \/ 7 Món sắp nấu · Bấm để quản lý #1 Cá kho tộ/,
      });
      const heading = screen.getByRole("heading", { name: "Món sắp nấu" });
      expect(heading).not.toHaveFocus();
      await user.click(tray);
      expect(heading).toHaveFocus();
      expect(tray).toHaveAttribute("aria-expanded", "true");
      if (closeAction === "Escape") await user.keyboard("{Escape}");
      else
        await user.click(
          screen.getByRole("button", { name: "Đóng hàng đợi Món sắp nấu" }),
        );
      expect(tray).toHaveFocus();
      expect(tray).toHaveAttribute("aria-expanded", "false");
      await user.click(tray);
      expect(heading).toHaveFocus();
    },
  );
});
