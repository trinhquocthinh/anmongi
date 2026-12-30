import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import {
  makePlannedDish,
  makeTestLot,
} from "../../../../../../test/kitchenTodayTestHelpers";
import { TodayHeroCard } from "./index";

function renderHeroCard(
  overrides: Partial<Parameters<typeof TodayHeroCard>[0]> = {},
) {
  return render(
    <MemoryRouter>
      <TodayHeroCard
        reminder={null}
        nextDish={makePlannedDish()}
        useSoonItems={[]}
        isReadOnly={false}
        isSubmitting={false}
        error={null}
        canRetry={false}
        onMarkDone={vi.fn()}
        onRetry={vi.fn()}
        onOpenCheckIn={vi.fn()}
        {...overrides}
      />
    </MemoryRouter>,
  );
}

describe("TodayHeroCard — phụ đề Sẵn sàng vào bếp", () => {
  it("chỉ thêm ' · Sẵn sàng vào bếp' khi đủ nguyên liệu sẵn sàng", () => {
    renderHeroCard({
      nextDish: makePlannedDish({ servings: 4 }),
      useSoonItems: [
        makeTestLot({
          ingredientId: "ing_fish",
          label: "Cá lóc",
          derivedStatus: "USE_SOON",
        }),
      ],
    });

    expect(
      screen.getByText("Chuẩn bị cho 4 phần · Sẵn sàng vào bếp"),
    ).toBeInTheDocument();
  });

  it("không thêm ' · Sẵn sàng vào bếp' khi thiếu nguyên liệu hoặc chỉ có lô REVIEW", () => {
    renderHeroCard({
      nextDish: makePlannedDish({ servings: 4 }),
      useSoonItems: [
        makeTestLot({
          ingredientId: "ing_fish",
          label: "Cá lóc",
          derivedStatus: "REVIEW",
        }),
      ],
    });

    expect(screen.getByText("Chuẩn bị cho 4 phần")).toBeInTheDocument();
    expect(screen.queryByText(/Sẵn sàng vào bếp/)).not.toBeInTheDocument();
  });

  it("không thêm ' · Sẵn sàng vào bếp' khi món không có nguyên liệu chính (totalCount = 0)", () => {
    renderHeroCard({
      nextDish: makePlannedDish({
        servings: 2,
        dishSnapshot: {
          name: "Món tự thêm",
          role: "MAIN",
          mainIngredients: [],
          subIngredients: [],
        },
      }),
      useSoonItems: [],
    });

    expect(screen.getByText("Chuẩn bị cho 2 phần")).toBeInTheDocument();
    expect(screen.queryByText(/Sẵn sàng vào bếp/)).not.toBeInTheDocument();
  });
});
