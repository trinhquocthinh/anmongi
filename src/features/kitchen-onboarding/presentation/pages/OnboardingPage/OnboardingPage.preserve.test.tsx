import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeSavedProfileBody,
  makeTestDish,
  makeTestMember,
  renderOnboardingPage,
  TEST_MEMBER_1,
  TEST_MEMBER_2,
} from "../../../../../../test/onboardingTestHelpers";

function makeFetch(putHandler: (url: string) => Response): typeof fetch {
  return vi.fn<typeof fetch>(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    if (init?.method === "PUT") return putHandler(url);
    if (url === "/api/v1/kitchen/profile")
      return jsonRes(200, { profile: null, favoriteDishIds: [] });
    if (url === "/api/v1/kitchen/member-preferences") {
      return jsonRes(200, {
        members: [
          makeTestMember(TEST_MEMBER_1, "Mẹ"),
          makeTestMember(TEST_MEMBER_2, "Bố"),
        ],
      });
    }
    return jsonRes(200, {
      catalogVersion: "v1",
      mainSeedCount: 1,
      dishes: [makeTestDish("dish_seed_a", "Thịt kho tàu")],
      ingredients: [{ id: "ing_pork", name: "Thịt heo" }],
    });
  });
}

async function fillAllSelections(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("radio", { name: "Miền Bắc" }));
  await user.click(screen.getByRole("button", { name: "Tăng số phần" }));
  const cards = screen.getAllByRole("article");
  const momCard = cards[0]!;
  await user.click(within(momCard).getByRole("button", { name: /Mềm/ }));
  await user.click(
    within(momCard).getByRole("button", { name: /Thích \(0\)/ }),
  );
  await user.click(within(momCard).getByRole("button", { name: /Thịt heo/ }));
  await user.click(screen.getByRole("button", { name: /Thịt kho tàu/ }));
  return { momCard, dadCard: cards[1]! };
}

function assertAllSelectionsKept(momCard: HTMLElement) {
  expect(screen.getByRole("radio", { name: "Miền Bắc" })).toBeChecked();
  expect(screen.getByText("3 phần")).toBeInTheDocument();
  expect(within(momCard).getByRole("button", { name: /Mềm/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(
    within(momCard).getByRole("button", { name: /Thịt heo/ }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /Thịt kho tàu/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
}

describe("OnboardingPage — giữ nguyên toàn bộ lựa chọn khi gặp 422 (mục 7)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("luôn tải hồ sơ mới khi mở, không dùng bản cũ màn Sổ món để lại", async () => {
    const baseFetch = makeFetch(() => jsonRes(503, {}));
    const fetchMock = vi.fn<typeof fetch>(async (input, init) =>
      String(input) === "/api/v1/kitchen/profile"
        ? jsonRes(200, makeSavedProfileBody("NORTH", 5))
        : baseFetch(input, init),
    );
    renderOnboardingPage(fetchMock, {
      cachedProfile: makeSavedProfileBody("SOUTH", 2),
    });
    expect(await screen.findByText("5 phần")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Miền Bắc" })).toBeChecked();
  });

  it("giữ nguyên mọi lựa chọn và giữ nguyên URL K02 khi PUT profile trả 422", async () => {
    const fetchMock = makeFetch((url) => {
      if (url.endsWith(TEST_MEMBER_1)) {
        return jsonRes(200, {
          ...makeTestMember(TEST_MEMBER_1, "Mẹ"),
          prepTags: ["SOFT"],
          likedIngredientIds: ["ing_pork"],
        });
      }
      return jsonRes(422, {
        error: { code: "ERR_INVALID_SERVINGS", message: "422" },
      });
    });

    const { router } = renderOnboardingPage(fetchMock);
    const user = userEvent.setup();
    const { momCard } = await fillAllSelections(user);

    await user.click(
      screen.getByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Số phần nấu phải là số nguyên lớn hơn hoặc bằng 1.",
    );
    expect(router.state.location.pathname).toBe("/onboarding");
    assertAllSelectionsKept(momCard);
  });

  it("giữ nguyên lựa chọn và đặt lỗi 422 trong đúng thẻ thành viên bị lỗi, không nằm ở thẻ khác", async () => {
    const fetchMock = makeFetch(() =>
      jsonRes(422, {
        error: { code: "ERR_PREFERENCE_CONFLICT", message: "422" },
      }),
    );

    const { router } = renderOnboardingPage(fetchMock);
    const user = userEvent.setup();
    const { momCard, dadCard } = await fillAllSelections(user);

    await user.click(
      screen.getByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );
    expect(await within(momCard).findByRole("alert")).toHaveTextContent(
      'Một nguyên liệu không thể nằm đồng thời ở cả mục "thích" và "không ăn".',
    );
    expect(within(dadCard).queryByRole("alert")).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/onboarding");
    assertAllSelectionsKept(momCard);
  });

  it("cuộn tới câu lỗi nằm ngoài tầm nhìn khi lưu bị từ chối", async () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    try {
      renderOnboardingPage(
        makeFetch(() =>
          jsonRes(422, {
            error: { code: "ERR_INVALID_SERVINGS", message: "422" },
          }),
        ),
      );
      await userEvent.click(
        await screen.findByRole("button", { name: "Lưu & Xem gợi ý món" }),
      );
      expect(scrolled).toEqual([await screen.findByRole("alert")]);
    } finally {
      Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    }
  });
});
