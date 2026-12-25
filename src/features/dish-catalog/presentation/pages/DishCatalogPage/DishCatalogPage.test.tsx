import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeCatalogDish,
  makeProfileBody,
  renderDishCatalogPage,
} from "../../../../../../test/dishCatalogTestHelpers";

const DISH_ID_1 = "dish_seed_ca_kho";
const DISH_ID_2 = "01955555-5555-7555-8555-555555555502";
const DISH_ID_3 = "dish_seed_canh_rau";

const SAMPLE_DISHES = [
  makeCatalogDish({
    id: DISH_ID_1,
    name: "Cá kho tộ",
    sourceType: "SEED",
    role: "MAIN",
    cookMethod: "BRAISE",
    prepTags: ["SOFT"],
    isFavorite: true,
  }),
  makeCatalogDish({
    id: DISH_ID_2,
    name: "Đậu phụ sốt cà",
    sourceType: "CUSTOM",
    catalogVersion: null,
    role: "MAIN",
    cookMethod: "STIR_FRY",
    prepTags: null,
    isFavorite: false,
  }),
  makeCatalogDish({
    id: DISH_ID_3,
    name: "Canh rau ngót",
    sourceType: "SEED",
    role: "SIDE_SOUP_VEG",
    cookMethod: "SOUP",
    prepTags: [],
    isFavorite: false,
  }),
];

function makeCatalogFetch(dishes = SAMPLE_DISHES) {
  return vi.fn<typeof fetch>(async (input) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url === "/api/v1/kitchen/profile") {
      return jsonRes(200, makeProfileBody({ favoriteDishIds: [DISH_ID_1] }));
    }
    return jsonRes(200, {
      catalogVersion: "v1",
      mainSeedCount: 1,
      dishes,
      ingredients: [],
    });
  });
}

describe("DishCatalogPage (K07 Sổ món - hiển thị, tìm, lọc)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hiện skeleton 4 thẻ khi đang tải, lỗi mạng có Thử lại, giữ dữ liệu cũ khi refetch lỗi", async () => {
    let attempts = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/profile") {
        return jsonRes(200, makeProfileBody({ favoriteDishIds: [DISH_ID_1] }));
      }
      attempts += 1;
      if (attempts === 1 || attempts === 3) {
        throw new TypeError("Failed to fetch");
      }
      return jsonRes(200, {
        catalogVersion: "v1",
        mainSeedCount: 1,
        dishes: [SAMPLE_DISHES[0]!],
        ingredients: [],
      });
    });

    const { queryClient } = renderDishCatalogPage(fetchMock);
    const skeleton = screen.getByRole("status", { name: /Đang tải/i });
    expect(skeleton).toHaveAttribute("aria-busy", "true");
    expect(skeleton.children).toHaveLength(4);

    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Cá kho tộ")).toBeInTheDocument();

    await queryClient.invalidateQueries({ queryKey: ["kitchen", "dishes"] });
    await waitFor(() => expect(attempts).toBe(3));
    expect(screen.getByText("Cá kho tộ")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("tìm không dấu, lọc theo chip, không khớp hiện Xóa lọc focus lại ô tìm, ẩn P6.1 và hiện Chưa gắn nhãn", async () => {
    renderDishCatalogPage(makeCatalogFetch());
    expect(await screen.findByText("Cá kho tộ")).toBeInTheDocument();

    expect(screen.getAllByText("Món mồi famizi").length).toBeGreaterThan(0);
    expect(screen.getByText("Món riêng")).toBeInTheDocument();
    expect(screen.getAllByText("Chưa gắn nhãn")).toHaveLength(2);
    expect(screen.queryByText(/Thêm món riêng|Thêm làm món riêng/i)).toBeNull();

    const user = userEvent.setup();
    const searchInput = screen.getByLabelText("Tìm tên món");

    await user.type(searchInput, "dau");
    expect(screen.getByText("Đậu phụ sốt cà")).toBeInTheDocument();
    expect(screen.queryByText("Cá kho tộ")).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.click(screen.getByRole("button", { name: "Canh/Rau" }));
    expect(screen.getByText("Canh rau ngót")).toBeInTheDocument();
    expect(screen.queryByText("Cá kho tộ")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Món ruột" }));
    expect(screen.getByText("Cá kho tộ")).toBeInTheDocument();
    expect(screen.queryByText("Canh rau ngót")).not.toBeInTheDocument();

    await user.type(searchInput, "khong ton tai");
    expect(
      screen.getByText("Chưa tìm thấy món khớp từ khóa này."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xóa lọc" }));
    expect(searchInput).toHaveValue("");
    expect(searchInput).toHaveFocus();
    expect(screen.getByText("Canh rau ngót")).toBeInTheDocument();
  });

  it("ở chế độ isReadOnly vẫn xem được món ruột nhưng không có nút đổi món ruột", async () => {
    renderDishCatalogPage(makeCatalogFetch(), { isReadOnly: true });
    expect(await screen.findByText("Cá kho tộ")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Món ruột:/i }),
    ).not.toBeInTheDocument();
    // Vẫn thấy dấu hiệu món ruột trên thẻ của Cá kho tộ
    expect(screen.getAllByText("Món ruột").length).toBeGreaterThanOrEqual(2);
  });
});
