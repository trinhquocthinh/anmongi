import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LogoutButton } from "./LogoutButton";

const mocks = vi.hoisted(() => ({
  clear: vi.fn(),
  clearIdentity: vi.fn(),
  flush: vi.fn(),
  list: vi.fn(),
  identity: {
    accountId: "account-a",
    householdId: "household-a",
    status: "ACTIVE",
  },
  records: [] as unknown[],
}));
vi.mock("../../shared/offline/useOfflineQueue", () => ({
  useOfflineQueue: () => ({
    records: mocks.records,
    loading: false,
    identity: mocks.identity,
  }),
}));
vi.mock("../../shared/offline/identity", () => ({
  refreshIdentity: async () => mocks.identity,
  clearPageIdentity: mocks.clearIdentity,
}));
vi.mock("../../shared/offline/indexedDbQueue", () => ({
  clearAccountRecords: mocks.clear,
  listRecords: mocks.list,
}));
vi.mock("../../shared/offline/flushQueue", () => ({ flushQueue: mocks.flush }));

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
async function openDialog() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Đăng xuất" }));
  await screen.findByRole("dialog", {}, { timeout: 10_000 });
  return user;
}
describe("LogoutButton", () => {
  beforeEach(() => {
    mocks.records = [];
    mocks.list.mockResolvedValue([]);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("mở xác nhận trước khi đăng xuất, giữ tùy chọn và chỉ xóa tài khoản sau thành công", async () => {
    localStorage.setItem("anmongi.largeText", "1");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }));
    const redirect = vi.fn();
    render(<LogoutButton label="Đăng xuất" onRedirect={redirect} />);
    const user = await openDialog();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Đăng xuất khỏi anmongi trên máy này?",
    );
    await user.click(
      screen.getByRole("button", { name: "Đăng xuất khỏi anmongi" }),
    );
    await waitFor(() => expect(redirect).toHaveBeenCalledWith("/"));
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/sessions/current",
      expect.objectContaining({ method: "DELETE", credentials: "same-origin" }),
    );
    expect(mocks.clear).toHaveBeenCalledWith("account-a");
    expect(mocks.clearIdentity).toHaveBeenCalledWith("account-a");
    expect(localStorage.getItem("anmongi.largeText")).toBe("1");
  });
  it("401 chuyển về / mà không xóa thao tác hay danh tính", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(401, {
        error: {
          code: "ERR_UNAUTHENTICATED",
          message: "Bạn cần đăng nhập lại.",
        },
      }),
    );
    const redirect = vi.fn();
    render(<LogoutButton label="Đăng xuất" onRedirect={redirect} />);
    const user = await openDialog();
    await user.click(
      screen.getByRole("button", { name: "Đăng xuất khỏi anmongi" }),
    );
    await waitFor(() => expect(redirect).toHaveBeenCalledWith("/"));
    expect(mocks.clear).not.toHaveBeenCalled();
    expect(mocks.clearIdentity).not.toHaveBeenCalled();
  });
  it("lỗi máy chủ giữ hộp thoại và cho thử lại", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(503, {
        error: { code: "ERR_UNAVAILABLE", message: "Máy chủ tạm bận." },
      }),
    );
    const redirect = vi.fn();
    render(<LogoutButton label="Đăng xuất" onRedirect={redirect} />);
    const user = await openDialog();
    await user.click(
      screen.getByRole("button", { name: "Đăng xuất khỏi anmongi" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /famizi đang bảo trì/i,
    );
    expect(redirect).not.toHaveBeenCalled();
    expect(mocks.clear).not.toHaveBeenCalled();
  });
  it("đồng bộ còn thao tác thì không đăng xuất", async () => {
    mocks.records = [{}, {}];
    mocks.list.mockResolvedValue([{}]);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }));
    render(<LogoutButton label="Đăng xuất" />);
    const user = await openDialog();
    await user.click(
      screen.getByRole("button", { name: "Đồng bộ ngay rồi đăng xuất" }),
    );
    expect(
      await screen.findByText(/Còn 1 thao tác chưa đồng bộ/),
    ).toBeVisible();
    expect(mocks.flush).toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("ngoại tuyến giữ hộp thoại và khuyên Hủy", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    mocks.records = [{}];
    render(<LogoutButton label="Đăng xuất" />);
    const user = await openDialog();
    await user.click(
      screen.getByRole("button", { name: "Đồng bộ ngay rồi đăng xuất" }),
    );
    expect(await screen.findByText(/Bạn nên bấm Hủy/)).toBeVisible();
    expect(mocks.clear).not.toHaveBeenCalled();
  });
});
