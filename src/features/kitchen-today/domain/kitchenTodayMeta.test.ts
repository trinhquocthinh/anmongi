import { describe, expect, it } from "vitest";
import { makeTestLot } from "../../../../test/pantryTestHelpers";
import { makePlannedDish } from "../../../../test/plannedDishesTestHelpers";
import {
  buildHeroReadiness,
  formatDefrostReminderHeading,
  getVietnamGreeting,
  sortPlannedDishes,
} from "./kitchenTodayMeta";

describe("kitchenTodayMeta", () => {
  it("trả lời chào đúng theo 4 mốc giờ Asia/Ho_Chi_Minh tại biên giờ", () => {
    expect(getVietnamGreeting(new Date("2026-12-25T03:59:00+07:00"))).toBe(
      "Chào buổi tối",
    );
    expect(getVietnamGreeting(new Date("2026-12-25T04:00:00+07:00"))).toBe(
      "Chào buổi sáng",
    );
    expect(getVietnamGreeting(new Date("2026-12-25T10:59:00+07:00"))).toBe(
      "Chào buổi sáng",
    );
    expect(getVietnamGreeting(new Date("2026-12-25T11:00:00+07:00"))).toBe(
      "Chào buổi trưa",
    );
    expect(getVietnamGreeting(new Date("2026-12-25T12:59:00+07:00"))).toBe(
      "Chào buổi trưa",
    );
    expect(getVietnamGreeting(new Date("2026-12-25T13:00:00+07:00"))).toBe(
      "Chào buổi chiều",
    );
    expect(getVietnamGreeting(new Date("2026-12-25T17:59:00+07:00"))).toBe(
      "Chào buổi chiều",
    );
    expect(getVietnamGreeting(new Date("2026-12-25T18:00:00+07:00"))).toBe(
      "Chào buổi tối",
    );
    expect(getVietnamGreeting(new Date("2026-12-25T00:00:00+07:00"))).toBe(
      "Chào buổi tối",
    );
  });

  it("tạo câu nhắc rã đông đúng cho một và nhiều nguyên liệu", () => {
    expect(
      formatDefrostReminderHeading({
        plannedDishName: "Cá kho tộ",
        frozenIngredientLabels: ["Cá lóc"],
      }),
    ).toBe("Cá kho tộ · Lấy Cá lóc từ ngăn đông xuống ngăn mát");

    expect(
      formatDefrostReminderHeading({
        plannedDishName: "Thịt kho trứng",
        frozenIngredientLabels: ["Thịt ba chỉ", "Tôm sú"],
      }),
    ).toBe(
      "Thịt kho trứng · Lấy Thịt ba chỉ, Tôm sú từ ngăn đông xuống ngăn mát",
    );
  });

  it("xếp món theo sortOrder tăng dần kể cả khi danh sách không theo thứ tự", () => {
    const third = makePlannedDish({
      id: "11111111-1111-4111-8111-111111111103",
      sortOrder: 3,
      dishSnapshot: {
        ...makePlannedDish().dishSnapshot,
        name: "Món số 3",
      },
    });
    const first = makePlannedDish({
      id: "11111111-1111-4111-8111-111111111101",
      sortOrder: 1,
      dishSnapshot: {
        ...makePlannedDish().dishSnapshot,
        name: "Món số 1",
      },
    });
    const second = makePlannedDish({
      id: "11111111-1111-4111-8111-111111111102",
      sortOrder: 2,
      dishSnapshot: {
        ...makePlannedDish().dishSnapshot,
        name: "Món số 2",
      },
    });

    expect(sortPlannedDishes([third, second, first])).toEqual([
      first,
      second,
      third,
    ]);
    expect(sortPlannedDishes([])).toEqual([]);
  });

  it("buildHeroReadiness không tính lô REVIEW là sẵn, kể cả khi nhãn nằm trong frozenIngredientLabels", () => {
    const dish = makePlannedDish({
      dishSnapshot: {
        name: "Cá kho tộ",
        role: "MAIN",
        mainIngredients: [
          { ingredientId: "ing_fish", label: "Cá lóc", aisle: "MEAT_SEAFOOD" },
          {
            ingredientId: "ing_pork",
            label: "Thịt ba chỉ",
            aisle: "MEAT_SEAFOOD",
          },
        ],
        subIngredients: [],
      },
    });
    const reminder = {
      id: "44444444-4444-4444-8444-444444444401",
      plannedDishId: dish.id,
      plannedDishName: "Cá kho tộ",
      frozenIngredientLabels: ["Cá lóc"],
      frozenLotTokens: [],
      status: "OPEN" as const,
      updatedAt: "2026-12-25T08:00:00Z",
    };

    const reviewOnly = buildHeroReadiness(dish, reminder, [
      makeTestLot({
        id: "55555555-5555-4555-8555-555555555501",
        ingredientId: "ing_fish",
        label: "Cá lóc",
        derivedStatus: "REVIEW",
      }),
      makeTestLot({
        id: "55555555-5555-4555-8555-555555555502",
        ingredientId: "ing_other",
        label: "Thịt ba chỉ",
        derivedStatus: "REVIEW",
      }),
    ]);

    expect(reviewOnly.pills).toEqual([
      { label: "Cá lóc", ready: false },
      { label: "Thịt ba chỉ", ready: false },
    ]);
    expect(reviewOnly.readyCount).toBe(0);
    expect(reviewOnly.totalCount).toBe(2);
  });

  it("buildHeroReadiness vẫn tính sẵn khi có thêm một lô không phải REVIEW", () => {
    const dish = makePlannedDish({
      dishSnapshot: {
        name: "Cá kho tộ",
        role: "MAIN",
        mainIngredients: [
          { ingredientId: "ing_fish", label: "Cá lóc", aisle: "MEAT_SEAFOOD" },
        ],
        subIngredients: [],
      },
    });

    const mixed = buildHeroReadiness(dish, null, [
      makeTestLot({
        id: "55555555-5555-4555-8555-555555555501",
        ingredientId: "ing_fish",
        label: "Cá lóc",
        derivedStatus: "REVIEW",
      }),
      makeTestLot({
        id: "55555555-5555-4555-8555-555555555502",
        ingredientId: "ing_fish",
        label: "Cá lóc",
        derivedStatus: "USE_SOON",
      }),
    ]);

    expect(mixed.pills).toEqual([{ label: "Cá lóc", ready: true }]);
    expect(mixed.readyCount).toBe(1);
    expect(mixed.totalCount).toBe(1);
  });

  it("buildHeroReadiness tính sẵn cho lô STORED ở CHILLER và chỉ tính sẵn FREEZER khi có nhắc rã đông", () => {
    const dish = makePlannedDish();
    const chiller = buildHeroReadiness(dish, null, [
      makeTestLot({
        ingredientId: "ing_fish",
        label: "Cá lóc",
        storageZone: "CHILLER",
        derivedStatus: "STORED",
      }),
    ]);
    expect(chiller).toEqual({
      pills: [{ label: "Cá lóc", ready: true }],
      readyCount: 1,
      totalCount: 1,
    });

    const freezerLot = makeTestLot({
      ingredientId: "ing_fish",
      label: "Cá lóc",
      storageZone: "FREEZER",
      derivedStatus: "STORED",
    });
    expect(buildHeroReadiness(dish, null, [freezerLot])).toEqual({
      pills: [{ label: "Cá lóc", ready: false }],
      readyCount: 0,
      totalCount: 1,
    });

    const reminder = {
      id: "44444444-4444-4444-8444-444444444401",
      plannedDishId: dish.id,
      plannedDishName: "Cá kho tộ",
      frozenIngredientLabels: ["Cá lóc"],
      frozenLotTokens: [],
      status: "OPEN" as const,
      updatedAt: "2026-12-25T08:00:00Z",
    };
    expect(buildHeroReadiness(dish, reminder, [freezerLot])).toEqual({
      pills: [{ label: "Cá lóc", ready: true }],
      readyCount: 1,
      totalCount: 1,
    });
  });

  it("buildHeroReadiness tính readyCount và totalCount trên đủ 5 nguyên liệu chính nhưng chỉ hiện 4 pills đầu", () => {
    const labels = ["Cá lóc", "Cà chua", "Thơm", "Đậu bắp", "Bạc hà"];
    const dish = makePlannedDish({
      dishSnapshot: {
        name: "Canh chua cá lóc",
        role: "SIDE_SOUP_VEG",
        mainIngredients: labels.map((label, i) => ({
          ingredientId: `ing_${i + 1}`,
          label,
          aisle: i === 0 ? "MEAT_SEAFOOD" : "VEG_HERB",
        })),
        subIngredients: [],
      },
    });
    const lots = labels.slice(0, 4).map((label, i) =>
      makeTestLot({
        ingredientId: `ing_${i + 1}`,
        label,
        storageZone: "CHILLER",
        derivedStatus: "STORED",
      }),
    );

    const result = buildHeroReadiness(dish, null, lots);
    expect(result.readyCount).toBe(4);
    expect(result.totalCount).toBe(5);
    expect(result.pills).toHaveLength(4);
    expect(result.pills.every((p) => p.ready)).toBe(true);
  });
});
