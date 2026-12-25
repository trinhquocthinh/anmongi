import { act, screen, waitFor } from "@testing-library/react";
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

describe("OnboardingPage — review vòng 1 (mục 1-3)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("1. rời màn khi đang lưu thì không kéo người dùng sang /planned-dishes khi PUT xong", async () => {
    const pending: { resolve: ((r: Response) => void) | null } = {
      resolve: null,
    };
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PUT") {
        return await new Promise<Response>((r) => {
          pending.resolve = r;
        });
      }
      if (url === "/api/v1/kitchen/profile")
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      if (url === "/api/v1/kitchen/member-preferences")
        return jsonRes(200, { members: [] });
      return jsonRes(200, {
        catalogVersion: "v1",
        mainSeedCount: 0,
        dishes: [],
        ingredients: [],
      });
    });

    const { router } = renderOnboardingPage(fetchMock, {
      initialPath: "/settings/kitchen-profile",
    });
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );
    await screen.findByRole("button", { name: "Đang lưu…" });

    await act(async () => {
      await router.navigate("/today");
    });
    expect(router.state.location.pathname).toBe("/today");

    await act(async () => {
      pending.resolve?.(jsonRes(200, makeSavedProfileBody()));
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(router.state.location.pathname).toBe("/today");
  });

  it("2. dishes tải lại ở nền bị lỗi khi đã có data thì không thay form bằng màn lỗi", async () => {
    let dishCalls = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/profile")
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      if (url === "/api/v1/kitchen/member-preferences")
        return jsonRes(200, { members: [] });
      dishCalls += 1;
      if (dishCalls === 1) {
        return jsonRes(200, {
          catalogVersion: "v1",
          mainSeedCount: 1,
          dishes: [makeTestDish("dish_seed_a", "Thịt kho")],
          ingredients: [],
        });
      }
      return jsonRes(503, {
        error: { code: "ERR_UNAVAILABLE", message: "503" },
      });
    });

    const { queryClient } = renderOnboardingPage(fetchMock);
    expect(
      await screen.findByRole("button", { name: /Thịt kho/ }),
    ).toBeInTheDocument();

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ["kitchen", "dishes"] });
    });
    expect(dishCalls).toBe(2);
    await waitFor(() => {
      expect(
        queryClient.getQueryState(["kitchen", "dishes"])?.error,
      ).toBeTruthy();
    });
    expect(
      screen.getByRole("heading", { name: "Khẩu vị & số phần" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Thử lại" }),
    ).not.toBeInTheDocument();
  });

  it("3. bấm Tải lại sau ERR_NOT_FOUND hiện skeleton khi refetch, xóa thành viên rời nhà và không PUT họ", async () => {
    let memberGetCalls = 0;
    const putUrls: string[] = [];
    const pendingReload: { resolve: ((r: Response) => void) | null } = {
      resolve: null,
    };

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PUT") {
        putUrls.push(url);
        if (url.endsWith(TEST_MEMBER_1))
          return jsonRes(404, {
            error: { code: "ERR_NOT_FOUND", message: "404" },
          });
        return jsonRes(200, makeSavedProfileBody());
      }
      if (url === "/api/v1/kitchen/profile")
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      if (url === "/api/v1/kitchen/member-preferences") {
        memberGetCalls += 1;
        // Lượt 2 là lần kiểm trước khi lưu; thành viên rời nhà ngay sau đó
        if (memberGetCalls <= 2) {
          return jsonRes(200, {
            members: [
              makeTestMember(TEST_MEMBER_1, "Anh A"),
              makeTestMember(TEST_MEMBER_2, "Chị B"),
            ],
          });
        }
        if (memberGetCalls > 3) {
          return jsonRes(200, {
            members: [makeTestMember(TEST_MEMBER_2, "Chị B")],
          });
        }
        return await new Promise<Response>((r) => {
          pendingReload.resolve = r;
        });
      }
      return jsonRes(200, {
        catalogVersion: "v1",
        mainSeedCount: 0,
        dishes: [],
        ingredients: [],
      });
    });

    const { router } = renderOnboardingPage(fetchMock);
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Anh A" });
    await user.click(screen.getAllByRole("button", { name: /Mềm/ })[0]!);
    await user.click(
      screen.getByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );
    await user.click(await screen.findByRole("button", { name: "Tải lại" }));

    expect(screen.getByRole("status", { name: /Đang tải/i })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await act(async () => {
      pendingReload.resolve?.(
        jsonRes(200, { members: [makeTestMember(TEST_MEMBER_2, "Chị B")] }),
      );
    });
    await screen.findByRole("heading", { name: "Chị B" });
    expect(
      screen.queryByRole("heading", { name: "Anh A" }),
    ).not.toBeInTheDocument();

    putUrls.length = 0;
    await user.click(
      screen.getByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/planned-dishes"),
    );
    expect(putUrls).toEqual(["/api/v1/kitchen/profile"]);
  });
});
