import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeCatalogDish,
  makeProfileBody,
  renderDishCatalogPage,
  TEST_HOUSEHOLD_A,
  TEST_HOUSEHOLD_B,
} from "../../../../../../test/dishCatalogTestHelpers";

const DISH_ID_1 = "dish_seed_ca_kho";
const DISH_ID_2 = "dish_seed_thit_rang";
const DISH_ID_DELETED = "dish_seed_da_xoa";
const DISH_1 = makeCatalogDish({
  id: DISH_ID_1,
  name: "Cá kho tộ",
  isFavorite: false,
});
const DISH_2 = makeCatalogDish({
  id: DISH_ID_2,
  name: "Thịt rang",
  isFavorite: false,
});

describe("DishCatalogPage (lưu Món ruột an toàn)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("đọc mới profile & dishes trước khi PUT: giữ món người khác vừa thêm, dùng region/khẩu phần mới nhất, loại mã đã mất", async () => {
    const putBodies: Array<Record<string, unknown>> = [];
    let profileReads = 0;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/profile" && init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        putBodies.push(body);
        return jsonRes(
          200,
          makeProfileBody({
            region: body.region as "NORTH",
            defaultServings: Number(body.defaultServings),
            favoriteDishIds: body.favoriteDishIds as string[],
          }),
        );
      }
      if (url === "/api/v1/kitchen/profile") {
        profileReads += 1;
        if (profileReads === 1) {
          return jsonRes(
            200,
            makeProfileBody({
              region: "SOUTH",
              defaultServings: 2,
              favoriteDishIds: [],
            }),
          );
        }
        return jsonRes(
          200,
          makeProfileBody({
            region: "NORTH",
            defaultServings: 5,
            favoriteDishIds:
              putBodies.length === 0
                ? [DISH_ID_2, DISH_ID_DELETED]
                : [DISH_ID_2, DISH_ID_1],
          }),
        );
      }
      return jsonRes(200, {
        catalogVersion: "v1",
        mainSeedCount: 2,
        dishes: [DISH_1, DISH_2],
        ingredients: [],
      });
    });

    renderDishCatalogPage(fetchMock);
    const favBtn = await screen.findByRole("button", {
      name: "Món ruột: Cá kho tộ",
    });
    const user = userEvent.setup();
    await user.click(favBtn);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Đã thêm Cá kho tộ vào món ruột",
    );
    expect(putBodies[0]).toMatchObject({
      region: "NORTH",
      defaultServings: 5,
      favoriteDishIds: [DISH_ID_2, DISH_ID_1],
    });
    expect(favBtn).toHaveAttribute("aria-pressed", "true");

    await user.click(favBtn);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Đã bỏ Cá kho tộ khỏi món ruột",
    );
    expect(putBodies[1]).toMatchObject({
      favoriteDishIds: [DISH_ID_2],
    });
    expect(favBtn).toHaveAttribute("aria-pressed", "false");
  });

  it("không PUT khi householdId đã thay đổi trên tab khác", async () => {
    let putCount = 0;
    let profileReads = 0;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "PUT") {
        putCount += 1;
        return jsonRes(200, makeProfileBody());
      }
      if (url === "/api/v1/kitchen/profile") {
        profileReads += 1;
        return jsonRes(
          200,
          makeProfileBody({
            householdId:
              profileReads === 1 ? TEST_HOUSEHOLD_A : TEST_HOUSEHOLD_B,
          }),
        );
      }
      return jsonRes(200, {
        catalogVersion: "v1",
        mainSeedCount: 1,
        dishes: [DISH_1],
        ingredients: [],
      });
    });

    renderDishCatalogPage(fetchMock);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Món ruột: Cá kho tộ" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nhà đang xem vừa thay đổi. Bạn kiểm tra lại rồi chọn nhé.",
    );
    expect(putCount).toBe(0);
  });

  it("bấm đôi gửi 1 PUT, thử lại sinh clientCommandId mới và ERR_DISH_NOT_FOUND tải lại", async () => {
    const putBodies: Array<Record<string, unknown>> = [];
    let putAttempt = 0;
    let dishesReads = 0;
    let resolveFirstPut: ((res: Response) => void) | undefined;

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/profile" && init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        putBodies.push(body);
        putAttempt += 1;
        if (putAttempt === 1) {
          return new Promise<Response>((resolve) => {
            resolveFirstPut = resolve;
          });
        }
        if (putAttempt === 2) {
          return jsonRes(
            200,
            makeProfileBody({
              favoriteDishIds: body.favoriteDishIds as string[],
            }),
          );
        }
        return jsonRes(404, {
          error: { code: "ERR_DISH_NOT_FOUND", message: "Không thấy món" },
        });
      }
      if (url === "/api/v1/kitchen/profile") {
        return jsonRes(
          200,
          makeProfileBody({
            favoriteDishIds: putAttempt >= 2 ? [DISH_ID_1] : [],
          }),
        );
      }
      dishesReads += 1;
      return jsonRes(200, {
        catalogVersion: "v1",
        mainSeedCount: 1,
        dishes: [{ ...DISH_1, isFavorite: putAttempt >= 2 }],
        ingredients: [],
      });
    });

    renderDishCatalogPage(fetchMock);
    const favBtn = await screen.findByRole("button", {
      name: "Món ruột: Cá kho tộ",
    });
    const user = userEvent.setup();
    await user.dblClick(favBtn);
    await waitFor(() => expect(putBodies).toHaveLength(1));
    expect(favBtn).toHaveAttribute("aria-pressed", "false");

    resolveFirstPut?.(
      jsonRes(503, { error: { code: "ERR_UNAVAILABLE", message: "Bảo trì" } }),
    );
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(favBtn).toHaveAttribute("aria-pressed", "false");

    await user.click(favBtn);
    await waitFor(() => expect(putBodies).toHaveLength(2));
    expect(putBodies[1]?.clientCommandId).not.toBe(
      putBodies[0]?.clientCommandId,
    );
    expect(favBtn).toHaveAttribute("aria-pressed", "true");

    const readsBeforeNotFound = dishesReads;
    await user.click(favBtn);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Không tìm thấy món ăn này trong sổ món của nhà mình.",
    );
    await waitFor(() =>
      expect(dishesReads).toBeGreaterThan(readsBeforeNotFound),
    );
  });
});
