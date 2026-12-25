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

  it.each([
    ["hồ sơ bếp", "/api/v1/kitchen/profile"],
    [
      "sở thích thành viên",
      `/api/v1/kitchen/member-preferences/${TEST_MEMBER_1}`,
    ],
  ])(
    "5. lưu lại sau khi mất phản hồi vẫn ghi đè %s mà thiết bị khác vừa đổi",
    async (_label, targetUrl) => {
      const mom = makeTestMember(TEST_MEMBER_1, "Mẹ");
      const processed = new Map<string, unknown>();
      const stored = new Map<string, unknown>();
      let targetPuts = 0;

      const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
        const url = typeof input === "string" ? input : input.toString();
        if (init?.method === "PUT") {
          const { clientCommandId, ...content } = JSON.parse(
            String(init.body),
          ) as Record<string, unknown>;
          const commandId = String(clientCommandId);
          // Như backend: mã đã xử lý thì phát lại phản hồi, không ghi
          if (!processed.has(commandId)) {
            stored.set(url, content);
            processed.set(
              commandId,
              url.endsWith(TEST_MEMBER_1)
                ? { ...mom, ...content }
                : makeSavedProfileBody(
                    String(content.region),
                    Number(content.defaultServings),
                  ),
            );
          }
          if (url === targetUrl) {
            targetPuts += 1;
            if (targetPuts === 1) throw new TypeError("Failed to fetch");
          }
          return jsonRes(200, processed.get(commandId));
        }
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

      const { router } = renderOnboardingPage(fetchMock);
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /Mềm/ }));
      await user.click(screen.getByRole("radio", { name: "Miền Bắc" }));
      const save = screen.getByRole("button", { name: "Lưu & Xem gợi ý món" });
      await user.click(save);
      await screen.findByRole("alert");

      const wanted = stored.get(targetUrl);
      expect(wanted).toBeDefined();
      stored.set(targetUrl, "thiết bị khác ghi");

      await user.click(save);
      await waitFor(() =>
        expect(router.state.location.pathname).toBe("/planned-dishes"),
      );
      expect(targetPuts).toBe(2);
      expect(stored.get(targetUrl)).toEqual(wanted);
    },
  );
});
