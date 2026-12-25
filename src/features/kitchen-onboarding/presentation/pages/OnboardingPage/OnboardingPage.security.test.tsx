import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeSavedProfileBody,
  makeTestMember,
  renderOnboardingPage,
  TEST_MEMBER_1,
  TEST_MEMBER_2,
} from "../../../../../../test/onboardingTestHelpers";
import { KITCHEN_STATUS_QUERY_KEY } from "../../../../../shared/constants/kitchenStatusQueryKey";

const SAVE_LABEL = "Lưu & Xem gợi ý món";

function makeFetch(options: {
  members: () => ReturnType<typeof makeTestMember>[];
  onPut: (body: Record<string, unknown>) => Response | Promise<Response>;
}) {
  return vi.fn<typeof fetch>(async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    if (init?.method === "PUT") {
      return options.onPut(
        JSON.parse(String(init.body)) as Record<string, unknown>,
      );
    }
    if (url === "/api/v1/kitchen/profile")
      return jsonRes(200, { profile: null, favoriteDishIds: [] });
    if (url === "/api/v1/kitchen/member-preferences")
      return jsonRes(200, { members: options.members() });
    return jsonRes(200, {
      catalogVersion: "v1",
      mainSeedCount: 0,
      dishes: [],
      ingredients: [],
    });
  });
}

describe("OnboardingPage — an toàn khi lưu", () => {
  it("không ghi gì và tải lại dữ liệu khi phiên đã chuyển sang nhà khác", async () => {
    let members = [makeTestMember(TEST_MEMBER_1, "Mẹ nhà A")];
    const onPut = vi.fn(() => jsonRes(200, makeSavedProfileBody()));
    const { router } = renderOnboardingPage(
      makeFetch({ members: () => members, onPut }),
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "Miền Bắc" }));

    members = [makeTestMember(TEST_MEMBER_2, "Bố nhà B")];
    await user.click(screen.getByRole("button", { name: SAVE_LABEL }));

    expect(await screen.findByText("Bố nhà B")).toBeInTheDocument();
    expect(screen.queryByText("Mẹ nhà A")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Thành viên trong nhà vừa thay đổi. Bạn kiểm tra lại rồi lưu nhé.",
    );
    expect(screen.getByRole("radio", { name: "Pha trộn" })).toBeChecked();
    expect(onPut).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe("/onboarding");
  });

  it.each(["ERR_COMMAND_EXPIRED", "ERR_COMMAND_ID_CONFLICT", "ERR_VALIDATION"])(
    "dùng mã lệnh mới ở lượt lưu sau khi server từ chối mã cũ bằng %s",
    async (code) => {
      const commandIds: unknown[] = [];
      const { router } = renderOnboardingPage(
        makeFetch({
          members: () => [],
          onPut: (body) => {
            commandIds.push(body.clientCommandId);
            return commandIds.length === 1
              ? jsonRes(409, { error: { code, message: "từ chối" } })
              : jsonRes(200, makeSavedProfileBody());
          },
        }),
      );
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: SAVE_LABEL }));
      await screen.findByRole("alert");
      await user.click(screen.getByRole("button", { name: SAVE_LABEL }));
      await waitFor(() =>
        expect(router.state.location.pathname).not.toBe("/onboarding"),
      );
      expect(commandIds).toHaveLength(2);
      expect(commandIds[1]).not.toBe(commandIds[0]);
    },
  );

  it("không đổi trạng thái bếp thành công khi status đang lỗi lúc lưu xong", async () => {
    const { queryClient, router } = renderOnboardingPage(
      makeFetch({
        members: () => [],
        onPut: async () => {
          queryClient.setQueryData(KITCHEN_STATUS_QUERY_KEY, {
            hasKitchenProfile: false,
          });
          await queryClient
            .fetchQuery({
              queryKey: KITCHEN_STATUS_QUERY_KEY,
              queryFn: () => Promise.reject(new Error("403")),
              staleTime: 0,
            })
            .catch(() => undefined);
          return jsonRes(200, makeSavedProfileBody());
        },
      }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: SAVE_LABEL }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).not.toBe("/onboarding"),
    );
    expect(queryClient.getQueryState(KITCHEN_STATUS_QUERY_KEY)?.status).toBe(
      "error",
    );
  });

  it("không giữ sở thích trong mutation cache sau khi rời màn", async () => {
    const { queryClient, router } = renderOnboardingPage(
      makeFetch({
        members: () => [],
        onPut: () => jsonRes(200, makeSavedProfileBody()),
      }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: SAVE_LABEL }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).not.toBe("/onboarding"),
    );
    await waitFor(() =>
      expect(queryClient.getMutationCache().getAll()).toHaveLength(0),
    );
  });
});
