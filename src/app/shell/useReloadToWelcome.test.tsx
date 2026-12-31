import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderAppAt, statusBody } from "../../../test/appShellTestHelpers";
import {
  jsonResponse,
  makeErrorJson,
  todayEmptyResponse,
} from "../../../test/kitchenTodayTestHelpers";
import { KITCHEN_STATUS_QUERY_KEY } from "../../shared/constants/kitchenStatusQueryKey";
import { appHttpClient } from "../apiClient";
import { reloadPage } from "./reloadPage";

vi.mock("./reloadPage", () => ({
  reloadPage: vi.fn(),
}));

const WELCOME_RELOAD_KEY = "anmongi.welcomeReload";
const reloadPageMock = vi.mocked(reloadPage);

function unauthenticatedResponse(): Response {
  return makeErrorJson(401, "ERR_UNAUTHENTICATED", "Bạn cần đăng nhập lại.");
}

describe("useReloadToWelcome", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    reloadPageMock.mockReset();
    sessionStorage.clear();
    localStorage.clear();
  });

  it("đặt khóa sessionStorage, gọi reloadPage đúng 1 lần và không đụng localStorage khi mở app mà mọi API trả 401", async () => {
    localStorage.setItem("anmongi.largeText", "1");
    let keyAtReload: string | null = null;
    reloadPageMock.mockImplementation(() => {
      keyAtReload = sessionStorage.getItem(WELCOME_RELOAD_KEY);
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      unauthenticatedResponse(),
    );

    renderAppAt(["/today"], true);

    await waitFor(() => {
      expect(reloadPageMock).toHaveBeenCalledTimes(1);
    });
    expect(keyAtReload).toBe("1");
    expect(sessionStorage.getItem(WELCOME_RELOAD_KEY)).toBe("1");
    expect(localStorage.getItem("anmongi.largeText")).toBe("1");
    expect(localStorage.length).toBe(1);
  });

  it("không tải lại và vẫn hiện liên kết Đăng nhập lại khi khóa sessionStorage đã có", async () => {
    sessionStorage.setItem(WELCOME_RELOAD_KEY, "1");
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      unauthenticatedResponse(),
    );

    renderAppAt(["/today"], true);

    expect(
      await screen.findByRole("link", { name: "Đăng nhập lại" }),
    ).toBeInTheDocument();
    expect(reloadPageMock).not.toHaveBeenCalled();
  });

  it("không tải lại khi đã có status 200 rồi appHttpClient trả 401 hoặc refetch status trả 401", async () => {
    let statusCalls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/status") {
        statusCalls += 1;
        return statusCalls === 1
          ? jsonResponse(200, statusBody(true))
          : unauthenticatedResponse();
      }
      if (url === "/api/v1/kitchen/ping") {
        return unauthenticatedResponse();
      }
      return todayEmptyResponse(url) ?? jsonResponse(200, {});
    });

    const { queryClient } = renderAppAt(["/today"], true);

    await waitFor(() => {
      expect(queryClient.getQueryData(KITCHEN_STATUS_QUERY_KEY)).toBeDefined();
    });

    await act(async () => {
      await Promise.allSettled([
        appHttpClient({ path: "/api/v1/kitchen/ping", schema: null }),
      ]);
    });

    expect(
      screen.getByRole("link", { name: "Đăng nhập lại" }),
    ).toBeInTheDocument();
    expect(reloadPageMock).not.toHaveBeenCalled();

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: KITCHEN_STATUS_QUERY_KEY,
      });
    });

    await waitFor(() => {
      expect(statusCalls).toBe(2);
      expect(
        queryClient.getQueryState(KITCHEN_STATUS_QUERY_KEY)?.error,
      ).toBeTruthy();
    });
    expect(reloadPageMock).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(WELCOME_RELOAD_KEY)).toBeNull();
  });

  it("không tải lại khi trang đã có dữ liệu mà status đến sau mới trả 401", async () => {
    let releaseStatus: () => void = () => undefined;
    const statusGate = new Promise<void>((resolve) => {
      releaseStatus = resolve;
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/status") {
        await statusGate;
        return unauthenticatedResponse();
      }
      return todayEmptyResponse(url) ?? jsonResponse(200, {});
    });

    renderAppAt(["/today"], true);
    await screen.findByText("Hôm nay bếp nhà chưa có việc gấp.");
    act(() => releaseStatus());

    expect(
      await screen.findByRole("link", { name: "Đăng nhập lại" }),
    ).toBeInTheDocument();
    expect(reloadPageMock).not.toHaveBeenCalled();
  });

  it("xóa khóa sessionStorage cũ khi status trả về 200", async () => {
    sessionStorage.setItem(WELCOME_RELOAD_KEY, "1");
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      return todayEmptyResponse(url) ?? jsonResponse(200, statusBody(true));
    });

    renderAppAt(["/today"], true);

    await waitFor(() => {
      expect(sessionStorage.getItem(WELCOME_RELOAD_KEY)).toBeNull();
    });
    expect(reloadPageMock).not.toHaveBeenCalled();
  });

  it("xóa khóa sessionStorage cũ khi tài khoản đã đăng nhập nhưng chưa có nhà (403)", async () => {
    sessionStorage.setItem(WELCOME_RELOAD_KEY, "1");
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      makeErrorJson(403, "ERR_NOT_HOUSEHOLD_MEMBER", "Bạn chưa thuộc nhà nào."),
    );

    renderAppAt(["/today"], true);

    await waitFor(() => {
      expect(sessionStorage.getItem(WELCOME_RELOAD_KEY)).toBeNull();
    });
    expect(reloadPageMock).not.toHaveBeenCalled();
  });

  it("không tải lại và app không vỡ khi sessionStorage.setItem ném lỗi", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage bị chặn", "SecurityError");
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      unauthenticatedResponse(),
    );

    renderAppAt(["/today"], true);

    expect(
      await screen.findByRole("link", { name: "Đăng nhập lại" }),
    ).toBeInTheDocument();
    expect(reloadPageMock).not.toHaveBeenCalled();
  });

  it("không tải lại khi mở app gặp lỗi 503", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      return (
        todayEmptyResponse(url) ??
        makeErrorJson(503, "ERR_UNAVAILABLE", "famizi đang bảo trì.")
      );
    });

    renderAppAt(["/today"], true);

    expect(
      await screen.findByRole("button", { name: "Thử lại" }),
    ).toBeInTheDocument();
    expect(reloadPageMock).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(WELCOME_RELOAD_KEY)).toBeNull();
  });

  it("không tải lại khi mở app gặp lỗi mạng", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new TypeError("Failed to fetch"),
    );

    const { queryClient } = renderAppAt(["/today"], true);

    await waitFor(() => {
      expect(
        queryClient.getQueryState(KITCHEN_STATUS_QUERY_KEY)?.error,
      ).toBeTruthy();
    });
    expect(reloadPageMock).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(WELCOME_RELOAD_KEY)).toBeNull();
  });
});
