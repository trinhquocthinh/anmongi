import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createMemoryRouter,
  RouterProvider,
  useLocation,
  useOutletContext,
} from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonResponse,
  makeErrorJson,
  todayEmptyResponse,
} from "../../test/kitchenTodayTestHelpers";
import {
  clearPendingPrefill,
  peekPendingPrefill,
} from "../shared/utils/prefill/prefillHolder";
import { appHttpClient } from "./apiClient";
import { AppShell } from "./AppShell";
import { createQueryClient } from "./queryClient";
import {
  renderAppAt,
  shoppingResponse,
  statusBody,
} from "../../test/appShellTestHelpers";

describe("Router và AppShell", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearPendingPrefill();
    localStorage.clear();
    // onlineManager của TanStack Query giữ trạng thái giữa các test; còn offline
    // thì mọi truy vấn của test sau bị treo.
    act(() => window.dispatchEvent(new Event("online")));
    document.documentElement.removeAttribute("data-text-size");
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  it("chuyển hướng / sang /today, giữ đúng một h1, một main, link bỏ qua và đặt document.title", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      return todayEmptyResponse(url) ?? jsonResponse(200, statusBody(true));
    });
    const { router } = renderAppAt(["/"]);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/today");
      expect(
        screen.getByText("Hôm nay bếp nhà chưa có việc gấp."),
      ).toBeInTheDocument();
    });

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Hôm nay",
    );
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(
      screen.getByRole("link", { name: "Bỏ qua đến nội dung" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Hôm nay · anmongi"));
  });

  it("dọn query prefillText trên /shopping-list và hiển thị S90 cho route không tồn tại", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(200, statusBody(true)),
    );
    const { router } = renderAppAt(["/shopping-list?prefillText=trung+ga"]);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/shopping-list");
      expect(router.state.location.search).toBe("");
      expect(screen.getByText("trung ga")).toBeInTheDocument();
      expect(document.title).toBe("Đi chợ · anmongi");
    });

    await act(async () => {
      await router.navigate("/khong-ton-tai");
    });

    await waitFor(() => {
      expect(screen.getByText("Không tìm thấy trang này.")).toBeInTheDocument();
    });
    expect(document.title).toBe("Không tìm thấy trang · anmongi");
    expect(
      screen.getByRole("link", { name: "Về trang Hôm nay" }),
    ).toHaveAttribute("href", "/today");
  });

  it("ẩn thanh đáy và hiện nút Quay lại ở /onboarding, /planned-dishes và /dishes", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(200, statusBody(true)),
    );
    const { router } = renderAppAt(["/planned-dishes"]);

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Món sắp nấu",
      );
    });
    expect(
      screen.queryByRole("navigation", { name: "Điều hướng chính" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hôm nay" })).toBeInTheDocument();

    await act(async () => {
      await router.navigate("/dishes");
    });
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Sổ món",
      );
    });
    expect(
      screen.queryByRole("navigation", { name: "Điều hướng chính" }),
    ).not.toBeInTheDocument();

    await act(async () => {
      await router.navigate("/onboarding");
    });
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Thiết lập bếp",
      );
    });
    expect(
      screen.queryByRole("navigation", { name: "Điều hướng chính" }),
    ).not.toBeInTheDocument();
  });

  it("[BR-046] chuyển sang /onboarding không giữ prefillText trong history.state, chuyển vào bộ giữ RAM, không chuyển ở /settings", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(200, statusBody(false)),
    );
    window.history.replaceState(null, "", "/shopping-list?prefillText=ca+chua");

    function OnboardingProbe() {
      const location = useLocation();
      const ctx = useOutletContext<{ effectiveGateLevel: number }>();
      return (
        <div>
          <span data-testid="from">
            {(location.state as { from?: string } | null)?.from ?? ""}
          </span>
          <span data-testid="gate">{ctx.effectiveGateLevel}</span>
        </div>
      );
    }

    const queryClient = createQueryClient();
    const router = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { path: "shopping-list", element: <p>Shopping</p> },
            { path: "onboarding", element: <OnboardingProbe /> },
            { path: "settings", element: <p>Settings</p> },
          ],
        },
      ],
      { initialEntries: ["/shopping-list?prefillText=ca+chua&foo=bar"] },
    );

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/onboarding");
    });
    expect(router.state.location.search).toBe("");
    expect(await screen.findByTestId("from")).toHaveTextContent(
      "/shopping-list",
    );
    const states = [router.state.location.state, window.history.state];
    expect(JSON.stringify(states)).not.toContain("prefillText");
    expect(window.location.search).not.toContain("prefillText");
    expect(peekPendingPrefill()).toBe("ca chua");
    expect(screen.getByTestId("gate")).toHaveTextContent("0");

    await act(async () => router.navigate("/settings"));
    expect(router.state.location.pathname).toBe("/settings");
  });

  it("hiện dải mất mạng, dải 401 chỉ encode pathname và ẩn dải 401 khi gọi thành công sau đó", async () => {
    const offlineText =
      "Đang mất mạng — thao tác thêm, tick mua, đổi món, cất đồ hay check-in vẫn lưu trên máy và tự đồng bộ khi có sóng";
    let pingCount = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/status") {
        return jsonResponse(200, statusBody(true));
      }
      const shopping = shoppingResponse(url);
      if (shopping) return shopping;
      pingCount += 1;
      if (pingCount === 1) {
        return makeErrorJson(
          401,
          "ERR_UNAUTHENTICATED",
          "Bạn cần đăng nhập lại.",
        );
      }
      return jsonResponse(200, { ok: true });
    });

    renderAppAt(["/shopping-list?prefillText=bi+mat"]);
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Đi chợ",
      );
      // Truy vấn trạng thái chạy trong effect: đã gọi fetch nghĩa là AppShell
      // đã gắn listener online/offline.
      expect(globalThis.fetch).toHaveBeenCalled();
    });

    act(() => window.dispatchEvent(new Event("offline")));
    expect(screen.getByText(offlineText)).toBeInTheDocument();

    act(() => window.dispatchEvent(new Event("online")));
    expect(screen.queryByText(offlineText)).not.toBeInTheDocument();

    await act(async () => {
      await Promise.allSettled([
        appHttpClient({ path: "/api/v1/kitchen/ping", schema: null }),
      ]);
    });
    expect(screen.getByRole("link", { name: "Đăng nhập lại" })).toHaveAttribute(
      "href",
      "/api/auth/start?returnTo=%2Fshopping-list",
    );

    await act(async () => {
      await appHttpClient({ path: "/api/v1/kitchen/ping", schema: null });
    });
    expect(
      screen.queryByRole("link", { name: "Đăng nhập lại" }),
    ).not.toBeInTheDocument();
  });

  it("hiện thông báo 503 kèm nút Thử lại khi máy chủ bảo trì", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = typeof input === "string" ? input : input.toString();
        return (
          todayEmptyResponse(url) ??
          makeErrorJson(
            503,
            "ERR_UNAVAILABLE",
            "famizi đang bảo trì. Dữ liệu bạn ghi vẫn được giữ trên máy.",
          )
        );
      });

    renderAppAt(["/today"], true);
    const user = userEvent.setup();

    await waitFor(() => {
      expect(
        screen.getByText(
          "famizi đang bảo trì. Dữ liệu bạn ghi vẫn được giữ trên máy.",
        ),
      ).toBeInTheDocument();
    });

    const callsBeforeRetry = fetchSpy.mock.calls.length;
    await user.click(screen.getByRole("button", { name: "Thử lại" }));

    await waitFor(() => {
      expect(fetchSpy.mock.calls.length).toBeGreaterThan(callsBeforeRetry);
    });
  });
});
