import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KITCHEN_STATUS_QUERY_KEY } from "../shared/constants/kitchenStatusQueryKey";
import { createQueryClient } from "./queryClient";
import { appRoutes } from "./router";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function statusBody(
  overrides: Partial<{
    hasKitchenProfile: boolean;
    householdStatus: "ACTIVE" | "DELETION_PENDING";
  }> = {},
) {
  return {
    hasKitchenProfile: overrides.hasKitchenProfile ?? true,
    householdStatus: overrides.householdStatus ?? "ACTIVE",
    gateV1Level: 0,
    plannedDishCount: 0,
    openDefrostReminder: null,
  };
}

function unavailableResponse(): Response {
  return jsonResponse(503, {
    error: {
      code: "ERR_UNAVAILABLE",
      message: "famizi đang bảo trì. Dữ liệu bạn ghi vẫn được giữ trên máy.",
      requestId: "12345678-1234-4123-8123-123456789012",
    },
  });
}

function notMemberErrorResponse(): Response {
  return jsonResponse(403, {
    error: {
      code: "ERR_NOT_HOUSEHOLD_MEMBER",
      message: "Bạn chưa thuộc nhà nào.",
      requestId: "12345678-1234-4123-8123-123456789012",
    },
  });
}

function renderAppAt(initialEntries: string[]) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { retry: false, refetchOnWindowFocus: false },
  });
  const router = createMemoryRouter(appRoutes, { initialEntries });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}

describe("AppShell: K01, S53, S91/S92 và title", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    document.documentElement.removeAttribute("data-text-size");
    window.dispatchEvent(new Event("online"));
  });

  it("hiện K01 khi lỗi ERR_NOT_HOUSEHOLD_MEMBER kể cả có cache cũ, không chuyển /onboarding, ẩn TabBar và giữ /settings", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(200, statusBody()))
      .mockResolvedValue(notMemberErrorResponse());

    const { router, queryClient } = renderAppAt(["/today"]);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: KITCHEN_STATUS_QUERY_KEY,
      });
    });

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Chào bạn đến với anmongi",
      );
    });

    expect(document.title).toBe("Chào bạn · anmongi");
    expect(router.state.location.pathname).toBe("/today");
    expect(
      screen.queryByRole("navigation", { name: "Điều hướng chính" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Tạo nhà mới" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Đăng xuất" }),
    ).toBeInTheDocument();

    await act(async () => {
      await router.navigate("/settings");
    });

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Cài đặt",
      );
      expect(screen.getByText("Trên anmongi")).toBeInTheDocument();
    });
  });

  it("giữ K01 và không hiện lại dữ liệu nhà cũ khi 503 đến sau 403, chỉ thoát K01 khi có lượt 200 mới", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse(200, statusBody({ householdStatus: "DELETION_PENDING" })),
      )
      .mockResolvedValueOnce(notMemberErrorResponse())
      .mockResolvedValueOnce(unavailableResponse())
      .mockResolvedValueOnce(jsonResponse(200, statusBody()));
    const { queryClient } = renderAppAt(["/today"]);
    const refetchStatus = () =>
      act(async () => {
        await queryClient.invalidateQueries({
          queryKey: KITCHEN_STATUS_QUERY_KEY,
        });
      });

    await screen.findByRole("link", { name: "Mở trang quản lý nhà" });
    await refetchStatus();
    await screen.findByRole("link", { name: "Tạo nhà mới" });

    await refetchStatus();
    await screen.findByRole("button", { name: "Thử lại" });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(
      screen.getByRole("link", { name: "Tạo nhà mới" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Mở trang quản lý nhà" }),
    ).not.toBeInTheDocument();

    await refetchStatus();
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Hôm nay",
      );
    });
  });

  it("giữ K01 trong lúc tải lại khi chưa từng có dữ liệu nhà", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(notMemberErrorResponse())
      .mockReturnValue(new Promise<Response>(() => {}));
    const { queryClient } = renderAppAt(["/today"]);

    await screen.findByRole("link", { name: "Tạo nhà mới" });
    act(() => {
      void queryClient.invalidateQueries({
        queryKey: KITCHEN_STATUS_QUERY_KEY,
      });
    });
    await waitFor(() => {
      expect(queryClient.isFetching()).toBe(1);
    });

    expect(
      screen.getByRole("link", { name: "Tạo nhà mới" }),
    ).toBeInTheDocument();
  });

  it("không hiện K01 khi gặp lỗi mạng hoặc 503 và giữ nội dung màn hình ở S91/S92", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(unavailableResponse());

    renderAppAt(["/today"]);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Thử lại" }),
      ).toBeInTheDocument();
    });

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Hôm nay",
    );
    expect(
      screen.queryByRole("link", { name: "Tạo nhà mới" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Màn này đang được xây dựng.")).toBeInTheDocument();

    act(() => window.dispatchEvent(new Event("offline")));
    expect(
      screen.getByText("Bạn đang mất kết nối. Dữ liệu trên máy vẫn được giữ."),
    ).toBeInTheDocument();
    expect(screen.getByText("Màn này đang được xây dựng.")).toBeInTheDocument();
  });

  it("hiện dải S53 ở đầu main khi householdStatus là DELETION_PENDING", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      jsonResponse(200, statusBody({ householdStatus: "DELETION_PENDING" })),
    );

    renderAppAt(["/pantry"]);

    await waitFor(() => {
      expect(
        screen.getByText(
          "Nhà mình đang trong 7 ngày chờ xóa. Bếp nhà tạm khóa ghi mới; bạn vẫn xem được dữ liệu. Chủ nhà có thể hủy xóa tại trang quản lý nhà.",
        ),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole("link", { name: "Mở trang quản lý nhà" }),
    ).toHaveAttribute("href", "https://accounts-sit.toniboy.io.vn/household");
  });

  it("đặt document.title đúng cho các route chính và không chứa prefillText", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      jsonResponse(200, statusBody()),
    );

    const cases: Array<[string, string]> = [
      ["/today", "Hôm nay · anmongi"],
      ["/planned-dishes", "Món sắp nấu · anmongi"],
      ["/pantry", "Bếp nhà · anmongi"],
      ["/shopping-list?prefillText=trung+ga+bi+mat", "Đi chợ · anmongi"],
      ["/settings", "Cài đặt · anmongi"],
      ["/settings/kitchen-profile", "Hồ sơ bếp · anmongi"],
      ["/dishes", "Sổ món · anmongi"],
    ];

    const { router } = renderAppAt([cases[0]![0]]);

    for (const [path, expectedTitle] of cases) {
      await act(async () => {
        await router.navigate(path);
      });
      await waitFor(() => {
        expect(document.title).toBe(expectedTitle);
      });
      expect(document.title).not.toContain("prefillText");
      expect(document.title).not.toContain("bi+mat");
    }
  });
});
