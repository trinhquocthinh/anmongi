import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeTestLot } from "../../../../../../test/pantryTestHelpers";
import { UseSoonStrip } from "./index";

describe("UseSoonStrip (Cần dùng sớm)", () => {
  it("nhận 6 mục nhưng chỉ hiển thị tối đa 5 ô theo đúng thứ tự máy chủ và hiện nút +N lô khác", async () => {
    const items = Array.from({ length: 6 }, (_, idx) =>
      makeTestLot({
        id: `01955555-5555-7555-8555-55555555550${idx + 1}`,
        label: `Món số ${idx + 1}`,
        derivedStatus: "USE_SOON",
        reviewDate: "2026-12-26",
      }),
    );
    const onViewAll = vi.fn();

    render(
      <UseSoonStrip
        items={items}
        overflowCount={3}
        todayIso="2026-12-25"
        onViewAll={onViewAll}
      />,
    );

    const renderedTitles = screen
      .getAllByRole("article")
      .map((el) => el.textContent);
    expect(renderedTitles).toHaveLength(5);
    expect(renderedTitles[0]).toContain("Món số 1");
    expect(renderedTitles[4]).toContain("Món số 5");
    expect(screen.queryByText("Món số 6")).not.toBeInTheDocument();

    const overflowBtn = screen.getByRole("button", {
      name: "+3 nguyên liệu khác",
    });
    const user = userEvent.setup();
    await user.click(overflowBtn);
    expect(onViewAll).toHaveBeenCalledTimes(1);
  });

  it("ẩn hoàn toàn khối khi không có mục nào cần dùng sớm", () => {
    const { container } = render(
      <UseSoonStrip
        items={[]}
        overflowCount={0}
        todayIso="2026-12-25"
        onViewAll={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
