import { describe, expect, it } from "vitest";
import { makePlannedDish } from "../../../../test/plannedDishesTestHelpers";
import {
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
});
