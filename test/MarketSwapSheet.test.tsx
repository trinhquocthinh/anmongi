import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MarketSwapSheet,
  type MarketSwapSheetProps,
} from "../src/features/planned-dishes/presentation/components/MarketSwapSheet";
import { ALLERGY_DISCLAIMER_TEXT } from "../src/shared/constants/allergyDisclaimer";
import {
  makeDish,
  makePlannedDish,
  makeSuggestionItem,
  MEMBER_ID_A,
} from "./plannedDishesTestHelpers";

function makeSheetProps(
  overrides: Partial<MarketSwapSheetProps> = {},
): MarketSwapSheetProps {
  return {
    target: makePlannedDish(),
    marketGroup: null,
    includeDisliked: false,
    items: [
      makeSuggestionItem({
        dish: makeDish({ id: "dish_seed_thit_kho", name: "Thịt kho trứng" }),
        lastCookedDateHcm: "2026-12-20",
      }),
    ],
    hiddenDislikedCount: 0,
    isLoading: false,
    loadError: null,
    selectedDishId: null,
    isSwapping: false,
    swapError: null,
    canRetrySwap: false,
    onSelectMarketGroup: vi.fn(),
    onToggleDisliked: vi.fn(),
    onSelectDish: vi.fn(),
    onConfirmSwap: vi.fn(),
    onRetrySwap: vi.fn(),
    onRetryLoad: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
}

function renderSheet(overrides: Partial<MarketSwapSheetProps> = {}) {
  const props = makeSheetProps(overrides);
  render(<MarketSwapSheet {...props} />);
  return props;
}

describe("MarketSwapSheet", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-12-25T10:00:00+07:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("hiện tiêu đề đúng, thông báo giữ đồ đã mua, câu BR-018 và đúng 6 chip theo thứ tự", async () => {
    const user = userEvent.setup();
    const props = renderSheet();

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Đổi món Cá kho tộ ngay tại chợ",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Đồ bạn đã tick mua cho món cũ vẫn được giữ lại chờ cất tủ",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(ALLERGY_DISCLAIMER_TEXT)).toBeInTheDocument();

    const group = screen.getByRole("group", {
      name: /lọc nhanh theo nguyên liệu/i,
    });
    const chips = within(group).getAllByRole("button");
    expect(chips.map((btn) => btn.textContent)).toEqual([
      "Cá",
      "Heo",
      "Gà",
      "Bò",
      "Trứng–Đậu",
      "Rau–Củ",
    ]);
    chips.forEach((chip) =>
      expect(chip).toHaveAttribute("aria-pressed", "false"),
    );

    await user.click(chips[0]!);
    expect(props.onSelectMarketGroup).toHaveBeenCalledWith("FISH");
  });

  it("bấm chip đang chọn thì bỏ lọc, nút primary bị aria-disabled khi chưa chọn và bật khi đã chọn", async () => {
    const user = userEvent.setup();
    const props = renderSheet({ marketGroup: "PORK", selectedDishId: null });

    const heoChip = screen.getByRole("button", { name: "Heo" });
    expect(heoChip).toHaveAttribute("aria-pressed", "true");
    await user.click(heoChip);
    expect(props.onSelectMarketGroup).toHaveBeenCalledWith(null);

    const confirmBtn = screen.getByRole("button", { name: "Đổi sang món này" });
    expect(confirmBtn).toHaveAttribute("aria-disabled", "true");
    await user.click(confirmBtn);
    expect(props.onConfirmSwap).not.toHaveBeenCalled();

    const propsSelected = renderSheet({
      selectedDishId: "dish_seed_thit_kho",
    });
    const activeConfirm = screen
      .getAllByRole("button", { name: "Đổi sang món này" })
      .find((b) => b.getAttribute("aria-disabled") === "false");
    expect(activeConfirm).toBeDefined();
    await user.click(activeConfirm!);
    expect(propsSelected.onConfirmSwap).toHaveBeenCalledTimes(1);
  });

  it("hiện PrepTag, Cần mua, Không ăn và số ngày chưa nấu đúng (ẩn khi null, N<1 hoặc trùng lý do)", () => {
    renderSheet({
      items: [
        makeSuggestionItem({
          dish: makeDish({ id: "d1", name: "Thịt kho trứng" }),
          prepFitTier: "FITS_ALL",
          lastCookedDateHcm: "2026-12-20",
          missingIngredientsToBuy: [{ ingredientId: "ing_1", label: "Trứng" }],
          hasDislikedMember: true,
          dislikedByMembers: [{ memberId: MEMBER_ID_A, displayName: "Bé Na" }],
        }),
        makeSuggestionItem({
          dish: makeDish({ id: "d2", name: "Canh bí" }),
          prepFitTier: "ADJUSTABLE",
          prepAdjustmentTips: [
            { tag: "MILD", tip: "Nêm nhạt", forMembers: [MEMBER_ID_A] },
          ],
          lastCookedDateHcm: "2026-12-25",
        }),
        makeSuggestionItem({
          dish: makeDish({ id: "d3", name: "Gà xào" }),
          prepFitTier: "MISMATCH",
          prepMismatches: [
            { memberId: MEMBER_ID_A, displayName: "Bé Na", missingTag: "SOFT" },
          ],
          lastCookedDateHcm: "2026-12-18",
          reasons: [{ code: "NOT_RECENT", text: "7 ngày rồi chưa nấu" }],
        }),
      ],
    });

    expect(screen.getByText("Hợp cả nhà")).toBeInTheDocument();
    expect(screen.getByText("Chỉnh chút là hợp")).toBeInTheDocument();
    expect(screen.getByText("Chưa hợp với Bé Na")).toBeInTheDocument();
    expect(screen.getByText("Cần mua: Trứng")).toBeInTheDocument();
    expect(screen.getByText("Không ăn: Bé Na")).toBeInTheDocument();
    expect(screen.getByText("5 ngày rồi chưa nấu")).toBeInTheDocument();
    expect(screen.queryByText("0 ngày rồi chưa nấu")).not.toBeInTheDocument();
    expect(screen.getAllByText("7 ngày rồi chưa nấu")).toHaveLength(1);

    const exactDishBtn = screen.getByRole("button", { name: "Thịt kho trứng" });
    expect(exactDishBtn).toHaveAttribute("aria-pressed", "false");
    expect(exactDishBtn.querySelector("ul, p, div")).toBeNull();
  });

  it("hiện trạng thái đang tải (3 skeleton), rỗng có hiddenDislikedCount, rỗng khi đang lọc và lỗi GET", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <MarketSwapSheet {...makeSheetProps({ items: null, isLoading: true })} />,
    );

    const busy = screen.getByRole("status", { name: /đang tải/i });
    expect(busy.children).toHaveLength(3);

    const onToggleDisliked = vi.fn();
    const onSelectMarketGroup = vi.fn();
    rerender(
      <MarketSwapSheet
        {...makeSheetProps({
          marketGroup: "FISH",
          items: [],
          hiddenDislikedCount: 2,
          onSelectMarketGroup,
          onToggleDisliked,
        })}
      />,
    );
    expect(screen.getByText(/2 món/)).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Hiện món có người không ăn" }),
    );
    expect(onToggleDisliked).toHaveBeenCalledWith(true);
    await user.click(screen.getByRole("button", { name: "Bỏ lọc" }));
    expect(onSelectMarketGroup).toHaveBeenCalledWith(null);

    const onRetryLoad = vi.fn();
    rerender(
      <MarketSwapSheet
        {...makeSheetProps({
          includeDisliked: true,
          items: null,
          loadError: new Error("Lỗi tải"),
          onSelectMarketGroup,
          onToggleDisliked,
          onRetryLoad,
        })}
      />,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetryLoad).toHaveBeenCalledTimes(1);
    await user.click(
      screen.getByRole("button", { name: "Ẩn món có người không ăn" }),
    );
    expect(onToggleDisliked).toHaveBeenCalledWith(false);
  });
});
