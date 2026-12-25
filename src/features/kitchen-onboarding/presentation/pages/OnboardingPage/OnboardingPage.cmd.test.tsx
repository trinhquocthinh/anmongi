import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeSavedProfileBody,
  makeTestDish,
  makeTestMember,
  renderOnboardingPage,
  TEST_MEMBER_1,
} from "../../../../../../test/onboardingTestHelpers";

describe("OnboardingPage — review vòng 1 (mục 4-5)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("4. gặp ERR_DISH_NOT_FOUND thì invalidate dishes và lượt lưu sau tự lọc món đã xóa", async () => {
    let dishGetCalls = 0;
    const profileBodies: Array<Record<string, unknown>> = [];

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        profileBodies.push(body);
        if (profileBodies.length === 1) {
          return jsonRes(404, {
            error: { code: "ERR_DISH_NOT_FOUND", message: "404" },
          });
        }
        return jsonRes(
          200,
          makeSavedProfileBody(
            "MIXED",
            2,
            (body.favoriteDishIds as string[]) ?? [],
          ),
        );
      }
      if (url === "/api/v1/kitchen/profile")
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      if (url === "/api/v1/kitchen/member-preferences")
        return jsonRes(200, { members: [] });
      dishGetCalls += 1;
      const dishes =
        dishGetCalls === 1
          ? [
              makeTestDish("dish_seed_a", "Món A"),
              makeTestDish("dish_seed_gone", "Món cũ"),
            ]
          : [makeTestDish("dish_seed_a", "Món A")];
      return jsonRes(200, {
        catalogVersion: "v1",
        mainSeedCount: dishes.length,
        dishes,
        ingredients: [],
      });
    });

    const { router } = renderOnboardingPage(fetchMock);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /Món A/ }));
    await user.click(screen.getByRole("button", { name: /Món cũ/ }));
    await user.click(
      screen.getByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Không tìm thấy món ăn này trong sổ món của nhà mình.",
    );
    await waitFor(() => expect(dishGetCalls).toBe(2));

    await user.click(
      screen.getByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/planned-dishes"),
    );
    expect(profileBodies[1]?.favoriteDishIds).toEqual(["dish_seed_a"]);
  });

  it("5. clientCommandId đổi mới khi cùng tập lựa chọn nhưng khác thứ tự, giữ nguyên khi y hệt sau lỗi mạng", async () => {
    const memberCmdIds: string[] = [];
    let attempt = 0;
    const mom = makeTestMember(TEST_MEMBER_1, "Mẹ");

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PUT" && url.endsWith(TEST_MEMBER_1)) {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        memberCmdIds.push(String(body.clientCommandId));
        attempt += 1;
        if (attempt <= 2) throw new TypeError("Failed to fetch");
        return jsonRes(200, { ...mom, prepTags: body.prepTags });
      }
      if (init?.method === "PUT") return jsonRes(200, makeSavedProfileBody());
      if (url === "/api/v1/kitchen/profile")
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      if (url === "/api/v1/kitchen/member-preferences")
        return jsonRes(200, { members: [mom] });
      return jsonRes(200, {
        catalogVersion: "v1",
        mainSeedCount: 0,
        dishes: [],
        ingredients: [],
      });
    });

    renderOnboardingPage(fetchMock);
    const user = userEvent.setup();
    const soft = await screen.findByRole("button", { name: /Mềm/ });
    const mild = screen.getByRole("button", { name: /Nhạt/ });
    const save = screen.getByRole("button", { name: "Lưu & Xem gợi ý món" });

    await user.click(soft);
    await user.click(mild);
    await user.click(save);
    await screen.findByRole("alert");

    await user.click(save);
    await screen.findByRole("alert");
    expect(memberCmdIds[1]).toBe(memberCmdIds[0]);

    await user.click(soft);
    await user.click(soft);
    await user.click(save);
    await waitFor(() => expect(memberCmdIds).toHaveLength(3));
    expect(memberCmdIds[2]).not.toBe(memberCmdIds[1]);
  });
});
