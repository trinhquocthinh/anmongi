import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeDishesResponse,
  makeTestLot,
  renderPantryPage,
} from "../../../../../../test/pantryTestHelpers";

describe("PantryPage (K06 Bếp nhà)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("hiện skeleton 3 thẻ khi đang tải rồi hiện trạng thái rỗng với nút primary duy nhất", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/pantry-lots")
        return jsonRes(200, { lots: [] });
      if (url === "/api/v1/kitchen/use-soon")
        return jsonRes(200, { items: [], overflowCount: 0 });
      return jsonRes(200, makeDishesResponse());
    });

    renderPantryPage(fetchMock);
    const skeleton = screen.getByRole("status", { name: /Đang tải/i });
    expect(skeleton).toHaveAttribute("aria-busy", "true");
    expect(skeleton.children).toHaveLength(3);

    expect(
      await screen.findByText(/Tủ bếp chưa ghi nguyên liệu nào/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "+ Cất đồ đầu tiên" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "+ Cất đồ vào tủ" }),
    ).not.toBeInTheDocument();
    expect(
      document.querySelector('svg[aria-hidden="true"]'),
    ).toBeInTheDocument();
  });

  it("hiển thị đủ 3 huy hiệu trạng thái, ca hôm nay, câu cố định, ẩn P6.2/P6.4 ở cấp 0 và bấm +N lô khác focus khối 2", async () => {
    vi.setSystemTime(new Date("2026-12-25T10:00:00Z"));
    const storedLot = makeTestLot({
      id: "01955555-5555-7555-8555-555555555511",
      label: "Cà rốt",
      storageZone: "PANTRY_AMBIENT",
      lotSize: "MULTI_MEAL",
      reviewDate: "2026-12-30",
      derivedStatus: "STORED",
    });
    const todayUseSoonLot = makeTestLot({
      id: "01955555-5555-7555-8555-555555555512",
      label: "Thịt heo xay",
      storageZone: "CHILLER",
      lotSize: "SINGLE_MEAL",
      reviewDate: "2026-12-25",
      derivedStatus: "USE_SOON",
    });
    const futureUseSoonLot = makeTestLot({
      id: "01955555-5555-7555-8555-555555555513",
      label: "Rau cải",
      storageZone: "CHILLER",
      lotSize: "SINGLE_MEAL",
      reviewDate: "2026-12-26",
      derivedStatus: "USE_SOON",
    });
    const reviewLot = makeTestLot({
      id: "01955555-5555-7555-8555-555555555514",
      label: "Cá thu cấp đông",
      storageZone: "FREEZER",
      lotSize: "MULTI_MEAL",
      reviewDate: "2026-12-23",
      derivedStatus: "REVIEW",
    });

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/pantry-lots") {
        return jsonRes(200, {
          lots: [storedLot, todayUseSoonLot, futureUseSoonLot, reviewLot],
        });
      }
      if (url === "/api/v1/kitchen/use-soon") {
        return jsonRes(200, {
          items: [todayUseSoonLot, futureUseSoonLot],
          overflowCount: 2,
        });
      }
      return jsonRes(200, makeDishesResponse());
    });

    renderPantryPage(fetchMock);
    expect(
      await screen.findByText("Đã cất · Mốc kiểm tra 30/12"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Mốc kiểm tra hôm nay").length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getAllByText("Cần dùng sớm · Mốc 26/12").length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Chưa rõ · Qua mốc 23/12")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Mốc nhắc nhà mình xem lại đồ bảo quản thường, không phải hạn cam kết an toàn thực phẩm",
      ),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/hết hạn|an toàn tới ngày/i);

    // Ẩn P6.2 và P6.4 ở cấp 0, có link Sổ món
    expect(screen.queryByText(/Rà trước khi đi chợ/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Đổi ngăn/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sổ món" })).toHaveAttribute(
      "href",
      "/dishes",
    );

    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "+2 nguyên liệu khác" }),
    );
    const allLotsHeading = screen.getByRole("heading", {
      name: "Tất cả nguyên liệu đang mở",
    });
    expect(allLotsHeading).toHaveFocus();

    // Lọc theo ngăn tủ
    await user.click(screen.getByRole("tab", { name: "Ngăn đông (1)" }));
    expect(screen.getByText("Cá thu cấp đông")).toBeInTheDocument();
    expect(screen.queryByText("Cà rốt")).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Tất cả (4)" }));
    expect(screen.getByText("Cà rốt")).toBeInTheDocument();
  });

  it("hiện lỗi và cho thử lại; lỗi use-soon không làm mất danh sách lô", async () => {
    let lotsAttempts = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/pantry-lots") {
        lotsAttempts += 1;
        if (lotsAttempts === 1) {
          return jsonRes(503, {
            error: { code: "ERR_UNAVAILABLE", message: "Bảo trì" },
          });
        }
        return jsonRes(200, { lots: [makeTestLot({ label: "Ức gà tươi" })] });
      }
      if (url === "/api/v1/kitchen/use-soon") {
        return jsonRes(503, {
          error: { code: "ERR_UNAVAILABLE", message: "Bảo trì" },
        });
      }
      return jsonRes(200, makeDishesResponse());
    });

    renderPantryPage(fetchMock);
    const retryButtons = await screen.findAllByRole("button", {
      name: "Thử lại",
    });
    const user = userEvent.setup();
    await user.click(retryButtons[retryButtons.length - 1]!);

    expect(await screen.findByText("Ức gà tươi")).toBeInTheDocument();
    expect(lotsAttempts).toBe(2);
  });

  it("giữ dữ liệu cũ khi refetch danh sách lô gặp lỗi", async () => {
    let lotsAttempts = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/pantry-lots") {
        lotsAttempts += 1;
        if (lotsAttempts === 1) {
          return jsonRes(200, {
            lots: [makeTestLot({ label: "Đậu phụ non" })],
          });
        }
        return jsonRes(503, {
          error: { code: "ERR_UNAVAILABLE", message: "Bảo trì" },
        });
      }
      if (url === "/api/v1/kitchen/use-soon") {
        return jsonRes(200, { items: [], overflowCount: 0 });
      }
      return jsonRes(200, makeDishesResponse());
    });

    const { queryClient } = renderPantryPage(fetchMock);
    expect(await screen.findByText("Đậu phụ non")).toBeInTheDocument();

    await queryClient.invalidateQueries({
      queryKey: ["kitchen", "pantry-lots"],
    });
    await waitFor(() => expect(lotsAttempts).toBe(2));
    expect(screen.getByText("Đậu phụ non")).toBeInTheDocument();
  });

  it("ẩn nút cất đồ khi isReadOnly nhưng vẫn xem được danh sách lô", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/pantry-lots") {
        return jsonRes(200, { lots: [makeTestLot({ label: "Trứng gà ta" })] });
      }
      if (url === "/api/v1/kitchen/use-soon") {
        return jsonRes(200, { items: [], overflowCount: 0 });
      }
      return jsonRes(200, makeDishesResponse());
    });

    renderPantryPage(fetchMock, { isReadOnly: true });
    expect(await screen.findByText("Trứng gà ta")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /\+ Cất đồ/ }),
    ).not.toBeInTheDocument();
    // A3 & A4: không có data-gate-level và không render asideColumn rỗng khi không có use-soon
    expect(document.querySelector("[data-gate-level]")).toBeNull();
    expect(document.querySelector('[class*="asideColumn"]')).toBeNull();
  });
});
