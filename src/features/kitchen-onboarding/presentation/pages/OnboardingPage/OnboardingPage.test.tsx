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
  TEST_MEMBER_2,
} from "../../../../../../test/onboardingTestHelpers";

function makeMembersBody() {
  return {
    members: [
      makeTestMember(TEST_MEMBER_1, "Mẹ", "ACCOUNT"),
      makeTestMember(TEST_MEMBER_2, "Bé Bi", "NON_ACCOUNT"),
    ],
  };
}

function makeDishesBody() {
  return {
    catalogVersion: "v1",
    mainSeedCount: 1,
    dishes: [makeTestDish("dish_seed_thit_kho", "Thịt kho tàu")],
    ingredients: [{ id: "ing_pork", name: "Thịt heo" }],
  };
}

describe("OnboardingPage (K02)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hiện skeleton khi đang tải và cho phép bấm Thử lại khi một query lỗi", async () => {
    let profileAttempts = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/profile") {
        profileAttempts += 1;
        return profileAttempts === 1
          ? jsonRes(503, {
              error: { code: "ERR_UNAVAILABLE", message: "Bảo trì" },
            })
          : jsonRes(200, { profile: null, favoriteDishIds: [] });
      }
      if (url === "/api/v1/kitchen/member-preferences")
        return jsonRes(200, makeMembersBody());
      return jsonRes(200, makeDishesBody());
    });

    renderOnboardingPage(fetchMock);
    const skeleton = screen.getByRole("status", { name: /Đang tải/i });
    expect(skeleton).toHaveAttribute("aria-busy", "true");

    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Thử lại" }));
    expect(
      await screen.findByRole("heading", { name: "Khẩu vị & số phần" }),
    ).toBeInTheDocument();
    expect(profileAttempts).toBe(2);
  });

  it("điền sẵn MIXED, 2 phần khi profile null và lưu ngay không gửi favoriteDishIds", async () => {
    const putCalls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PUT") {
        putCalls.push({
          url,
          body: JSON.parse(String(init.body)) as Record<string, unknown>,
        });
        return jsonRes(200, makeSavedProfileBody());
      }
      if (url === "/api/v1/kitchen/profile")
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      if (url === "/api/v1/kitchen/member-preferences")
        return jsonRes(200, makeMembersBody());
      return jsonRes(200, makeDishesBody());
    });

    const { router } = renderOnboardingPage(fetchMock);
    expect(
      await screen.findByRole("radio", { name: "Pha trộn" }),
    ).toBeChecked();
    expect(screen.getByText("2 phần")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/planned-dishes"),
    );
    expect(putCalls).toHaveLength(1);
    expect("favoriteDishIds" in (putCalls[0]?.body ?? {})).toBe(false);
  });

  it("PUT tuần tự thành viên đổi trước rồi profile sau, đổi clientCommandId khi thử lại và không gửi lại thành viên đã lưu", async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    let member2FailOnce = true;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        calls.push({ url, body });
        if (url.endsWith(TEST_MEMBER_1)) {
          return jsonRes(200, {
            ...makeTestMember(TEST_MEMBER_1, "Mẹ"),
            prepTags: body.prepTags,
          });
        }
        if (url.endsWith(TEST_MEMBER_2)) {
          if (member2FailOnce) {
            member2FailOnce = false;
            return jsonRes(422, {
              error: { code: "ERR_PREFERENCE_CONFLICT", message: "Trùng" },
            });
          }
          return jsonRes(200, {
            ...makeTestMember(TEST_MEMBER_2, "Bé Bi", "NON_ACCOUNT"),
            prepTags: body.prepTags,
          });
        }
        return jsonRes(
          200,
          makeSavedProfileBody(
            String(body.region),
            Number(body.defaultServings),
            (body.favoriteDishIds as string[]) ?? [],
          ),
        );
      }
      if (url === "/api/v1/kitchen/profile")
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      if (url === "/api/v1/kitchen/member-preferences")
        return jsonRes(200, makeMembersBody());
      return jsonRes(200, makeDishesBody());
    });

    const { router } = renderOnboardingPage(fetchMock);
    await screen.findByRole("tab", { name: "Mẹ" });

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /Mềm/ }));
    await user.click(screen.getByRole("tab", { name: "Bé Bi" }));
    await user.click(screen.getByRole("button", { name: /Mềm/ }));
    await user.click(screen.getByRole("button", { name: /Thịt kho tàu/ }));

    await user.click(
      screen.getByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    const firstMember2CmdId = calls[1]?.body.clientCommandId;

    await user.click(
      screen.getByRole("button", { name: "Lưu & Xem gợi ý món" }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/planned-dishes"),
    );

    expect(calls.map((c) => c.url)).toEqual([
      `/api/v1/kitchen/member-preferences/${TEST_MEMBER_1}`,
      `/api/v1/kitchen/member-preferences/${TEST_MEMBER_2}`,
      `/api/v1/kitchen/member-preferences/${TEST_MEMBER_2}`,
      "/api/v1/kitchen/profile",
    ]);
    expect(calls[2]?.body.clientCommandId).not.toBe(firstMember2CmdId);
    expect(calls[3]?.body.favoriteDishIds).toEqual(["dish_seed_thit_kho"]);
  });

  it("ẩn nút Lưu và khóa lựa chọn khi ở chế độ chỉ đọc DELETION_PENDING", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/profile")
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      if (url === "/api/v1/kitchen/member-preferences")
        return jsonRes(200, makeMembersBody());
      return jsonRes(200, makeDishesBody());
    });

    renderOnboardingPage(fetchMock, { isReadOnly: true });
    expect(
      await screen.findByRole("radio", { name: "Pha trộn" }),
    ).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Lưu & Xem gợi ý món" }),
    ).not.toBeInTheDocument();
  });

  it("nút Bỏ qua, dùng mặc định bỏ qua mọi chỉnh sửa dở và chỉ lưu MIXED, 2 phần", async () => {
    const putCalls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PUT") {
        putCalls.push({
          url,
          body: JSON.parse(String(init.body)) as Record<string, unknown>,
        });
        return jsonRes(200, makeSavedProfileBody());
      }
      if (url === "/api/v1/kitchen/profile")
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      if (url === "/api/v1/kitchen/member-preferences")
        return jsonRes(200, makeMembersBody());
      return jsonRes(200, makeDishesBody());
    });

    const { router } = renderOnboardingPage(fetchMock);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "Miền Bắc" }));
    await user.click(screen.getByRole("button", { name: "Tăng số phần" }));
    await user.click(screen.getByRole("button", { name: /Mềm/ }));
    await user.click(
      screen.getByRole("button", { name: "Bỏ qua, dùng mặc định" }),
    );

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/planned-dishes"),
    );
    expect(putCalls).toHaveLength(1);
    expect(putCalls[0]?.url).toBe("/api/v1/kitchen/profile");
    expect(putCalls[0]?.body.region).toBe("MIXED");
    expect(putCalls[0]?.body.defaultServings).toBe(2);
    expect("favoriteDishIds" in (putCalls[0]?.body ?? {})).toBe(false);
  });
});
