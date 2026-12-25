import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeSavedProfileBody,
  makeTestMember,
  renderOnboardingPage,
  TEST_MEMBER_1,
} from "../../../../../../test/onboardingTestHelpers";

function makeBaseFetch(
  putHandler: (url: string, body: Record<string, unknown>) => Promise<Response>,
): typeof fetch {
  return vi.fn<typeof fetch>(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    if (init?.method === "PUT") {
      return putHandler(
        url,
        JSON.parse(String(init.body)) as Record<string, unknown>,
      );
    }
    if (url === "/api/v1/kitchen/profile")
      return jsonRes(200, { profile: null, favoriteDishIds: [] });
    if (url === "/api/v1/kitchen/member-preferences")
      return jsonRes(200, { members: [makeTestMember(TEST_MEMBER_1, "Mẹ")] });
    return jsonRes(200, {
      catalogVersion: "v1",
      mainSeedCount: 0,
      dishes: [],
      ingredients: [{ id: "ing_pork", name: "Thịt heo" }],
    });
  });
}

describe("OnboardingPage — xử lý lỗi, trạng thái lưu và đổi clientCommandId", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hiện lỗi đúng vị trí (servings, favorites, member ERR_NOT_FOUND kèm Tải lại) và đổi clientCommandId khi nội dung đổi", async () => {
    const cmdIds: string[] = [];
    let attempt = 0;

    const fetchMock = makeBaseFetch(async (url, body) => {
      cmdIds.push(String(body.clientCommandId));
      attempt += 1;
      if (attempt === 1) {
        return jsonRes(422, {
          error: { code: "ERR_INVALID_SERVINGS", message: "Số phần lỗi" },
        });
      }
      if (attempt === 2) {
        return jsonRes(404, {
          error: { code: "ERR_DISH_NOT_FOUND", message: "Món không có" },
        });
      }
      if (url.endsWith(TEST_MEMBER_1)) {
        return jsonRes(404, {
          error: { code: "ERR_NOT_FOUND", message: "Không tìm thấy." },
        });
      }
      return jsonRes(200, makeSavedProfileBody());
    });

    renderOnboardingPage(fetchMock);
    const saveBtn = await screen.findByRole("button", {
      name: "Lưu & Xem gợi ý món",
    });
    const user = userEvent.setup();

    await user.click(saveBtn);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Số phần nấu phải là số nguyên lớn hơn hoặc bằng 1.",
    );

    await user.click(screen.getByRole("button", { name: "Tăng số phần" }));
    await user.click(saveBtn);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Không tìm thấy món ăn này trong sổ món của nhà mình.",
    );
    expect(cmdIds[1]).not.toBe(cmdIds[0]);

    await user.click(screen.getByRole("button", { name: /Mềm/ }));
    await user.click(saveBtn);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Không tìm thấy.",
    );
    expect(screen.getByRole("button", { name: "Tải lại" })).toBeInTheDocument();
  });

  it("hiện Đang lưu…, vô hiệu nút và chặn bấm đúp trong lúc PUT đang chạy", async () => {
    const pending: { resolve: ((res: Response) => void) | null } = {
      resolve: null,
    };
    let putCount = 0;

    const fetchMock = makeBaseFetch(async () => {
      putCount += 1;
      return await new Promise<Response>((resolve) => {
        pending.resolve = resolve;
      });
    });

    const { router } = renderOnboardingPage(fetchMock);
    const saveBtn = await screen.findByRole("button", {
      name: "Lưu & Xem gợi ý món",
    });
    const user = userEvent.setup();

    await user.click(saveBtn);
    const savingBtn = await screen.findByRole("button", { name: "Đang lưu…" });
    expect(savingBtn).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Pha trộn" })).toBeDisabled();

    await user.click(savingBtn);
    expect(putCount).toBe(1);

    pending.resolve?.(jsonRes(200, makeSavedProfileBody()));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/planned-dishes");
    });
  });
});
