import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makePlannedDish } from "../../../../test/plannedDishesTestHelpers";
import type { QueueRecord } from "../../offline/indexedDbQueue";
import { OfflineRejectedDrawer } from "./index";

const mocks = vi.hoisted(() => ({
  records: [] as QueueRecord[],
  identity: {
    accountId: "account-a",
    householdId: "house-a",
    status: "ACTIVE",
  },
  refresh: vi.fn(),
  retry: vi.fn(),
  remove: vi.fn(),
  flush: vi.fn(),
}));
vi.mock("../../offline/useOfflineQueue", () => ({
  useOfflineQueue: () => ({
    records: mocks.records,
    identity: mocks.identity,
    loading: false,
  }),
}));
vi.mock("../../offline/identity", () => ({ refreshIdentity: mocks.refresh }));
vi.mock("../../offline/indexedDbQueue", () => ({
  retryRecord: mocks.retry,
  deleteRecord: mocks.remove,
}));
vi.mock("../../offline/flushQueue", () => ({ flushQueue: mocks.flush }));
function record(code = "ERR_COMMAND_EXPIRED"): QueueRecord {
  return {
    accountId: "account-a",
    label: "Thêm rau cải",
    state: "REJECTED",
    error: { code, message: "Thông báo máy chủ" },
    command: {
      type: "SHOPPING_ITEM_ADD",
      clientCommandId: "019b7618-0000-7000-8000-000000000001",
      createdAt: "2026-01-01T00:00:00.000Z",
      actorAccountId: "account-a",
      householdId: "house-a",
      domainAppKey: "procurement",
      payload: { label: "Rau cải", sourceKind: "MANUAL" },
    },
  };
}
function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <OfflineRejectedDrawer />
    </QueryClientProvider>,
  );
}
describe("K09 thao tác bị từ chối", () => {
  beforeEach(() => {
    mocks.records = [];
    mocks.identity.status = "ACTIVE";
    mocks.refresh.mockResolvedValue(mocks.identity);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });
  it("hiện câu trống chuẩn", () => {
    renderPage();
    expect(
      screen.getByText("Mọi thao tác trên máy đã đồng bộ xong với Bếp nhà."),
    ).toBeVisible();
  });
  it("hiện lý do Việt và thực hiện lại theo xác nhận", async () => {
    mocks.records = [record()];
    renderPage();
    expect(screen.getByText(/Lệnh thao tác đã quá cửa sổ/)).toBeVisible();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Xác nhận thực hiện lại" }));
    await waitFor(() =>
      expect(mocks.retry).toHaveBeenCalledWith(
        mocks.records[0],
        mocks.records[0]?.command.payload,
      ),
    );
    expect(mocks.flush).toHaveBeenCalled();
  });
  it("mất quyền thành viên chỉ cho bỏ", async () => {
    mocks.records = [record("ERR_NOT_HOUSEHOLD_MEMBER")];
    renderPage();
    expect(
      screen.queryByRole("button", { name: "Xác nhận thực hiện lại" }),
    ).not.toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Bỏ thao tác này" }));
    await waitFor(() =>
      expect(mocks.remove).toHaveBeenCalledWith(
        mocks.records[0]?.command.clientCommandId,
      ),
    );
  });
  it.each(["offline", "deletion"])("%s giữ thao tác", (mode) => {
    mocks.records = [record()];
    if (mode === "offline")
      vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    else mocks.identity.status = "DELETION_PENDING";
    renderPage();
    expect(
      screen.getByRole("button", { name: "Xác nhận thực hiện lại" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Bỏ thao tác này" }),
    ).toBeDisabled();
  });
  it("xung đột phiên bản hiển thị món hiện tại và gửi phiên bản mới nhất", async () => {
    const dish = makePlannedDish({ version: 8 });
    const rejected = record("ERR_STALE_PLANNED_DISH_VERSION");
    rejected.command = {
      ...rejected.command,
      type: "PLANNED_DISH_CHECK_IN",
      payload: { plannedDishId: dish.id, expectedVersion: 1, usedUpLotIds: [] },
    };
    mocks.records = [rejected];
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            queueVersion: 2,
            items: [dish],
            openDefrostReminder: null,
          }),
          {
            status: 200,
          },
        ),
    );
    renderPage();
    expect(
      await screen.findByText(`Món hiện tại: ${dish.dishSnapshot.name}`),
    ).toBeVisible();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Xác nhận thực hiện lại" }));
    await waitFor(() =>
      expect(mocks.retry).toHaveBeenCalledWith(
        rejected,
        expect.objectContaining({ expectedVersion: 8 }),
      ),
    );
  });
  it("món đã biến mất chỉ cho bỏ", async () => {
    const rejected = record("ERR_STALE_PLANNED_DISH_VERSION");
    rejected.command = {
      ...rejected.command,
      type: "PLANNED_DISH_CHECK_IN",
      payload: {
        plannedDishId: makePlannedDish().id,
        expectedVersion: 1,
        usedUpLotIds: [],
      },
    };
    mocks.records = [rejected];
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            queueVersion: 2,
            items: [],
            openDefrostReminder: null,
          }),
          {
            status: 200,
          },
        ),
    );
    renderPage();
    expect(
      await screen.findByText(/Món này không còn trong Món sắp nấu/),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Xác nhận thực hiện lại" }),
    ).not.toBeInTheDocument();
  });
  it("tài khoản đổi thì giữ nguyên thao tác", async () => {
    mocks.records = [record()];
    mocks.refresh.mockResolvedValue({
      ...mocks.identity,
      accountId: "account-b",
    });
    renderPage();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Bỏ thao tác này" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tài khoản đã thay đổi",
    );
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
