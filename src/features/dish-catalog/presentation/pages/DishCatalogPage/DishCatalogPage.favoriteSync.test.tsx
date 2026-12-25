import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonRes,
  makeCatalogDish,
  makeProfileBody,
  renderDishCatalogPage,
} from "../../../../../../test/dishCatalogTestHelpers";
import { KITCHEN_DISHES_QUERY_KEY } from "../../../../../shared/constants/kitchenDishesQueryKey";

const DISH_ID = "dish_seed_ca_kho";
const UNAVAILABLE = {
  error: { code: "ERR_UNAVAILABLE", message: "Bảo trì" },
};

function createKitchenServer() {
  const server = {
    favoriteDishIds: [] as string[],
    commandIds: [] as unknown[],
    putMode: "ok" as "ok" | "saved-but-lost" | "fail",
    profileMode: "ok" as "ok" | "missing" | "fail",
    heldDishReads: null as Array<(res: Response) => void> | null,
    dishesResponse: () =>
      jsonRes(200, {
        catalogVersion: "v1",
        mainSeedCount: 1,
        dishes: [
          makeCatalogDish({
            isFavorite: server.favoriteDishIds.includes(DISH_ID),
          }),
        ],
        ingredients: [],
      }),
  };
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    if (init?.method === "PUT") {
      const body = JSON.parse(String(init.body)) as {
        clientCommandId: string;
        favoriteDishIds: string[];
      };
      // Máy chủ thật phát lại phản hồi cũ khi gặp mã đã xử lý, không ghi lần nữa
      if (server.commandIds.includes(body.clientCommandId)) {
        return jsonRes(
          200,
          makeProfileBody({ favoriteDishIds: body.favoriteDishIds }),
        );
      }
      server.commandIds.push(body.clientCommandId);
      if (server.putMode === "fail") return jsonRes(503, UNAVAILABLE);
      server.favoriteDishIds = body.favoriteDishIds;
      if (server.putMode === "saved-but-lost") return jsonRes(503, UNAVAILABLE);
    }
    if (String(input) === "/api/v1/kitchen/profile") {
      if (server.profileMode === "fail") return jsonRes(503, UNAVAILABLE);
      if (server.profileMode === "missing") {
        return jsonRes(200, { profile: null, favoriteDishIds: [] });
      }
      return jsonRes(
        200,
        makeProfileBody({ favoriteDishIds: server.favoriteDishIds }),
      );
    }
    const { heldDishReads } = server;
    if (heldDishReads) {
      return new Promise<Response>((resolve) => heldDishReads.push(resolve));
    }
    return server.dishesResponse();
  });
  return { server, fetchMock };
}

const findFavoriteButton = () =>
  screen.findByRole("button", { name: "Món ruột: Cá kho tộ" });

describe("DishCatalogPage (đồng bộ Món ruột sau lỗi và đua lệnh)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ghi thật khi thiết bị khác đã bỏ món sau lượt mất phản hồi", async () => {
    const { server, fetchMock } = createKitchenServer();
    renderDishCatalogPage(fetchMock);
    const button = await findFavoriteButton();
    const user = userEvent.setup();

    server.putMode = "saved-but-lost";
    await user.click(button);
    await screen.findByRole("alert");

    server.favoriteDishIds = [];
    server.putMode = "ok";
    await user.click(button);
    await screen.findByRole("status");
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(server.favoriteDishIds).toEqual([DISH_ID]);
  });

  it("không để lượt tải sổ món cũ đang bay ghi đè kết quả vừa lưu", async () => {
    const { server, fetchMock } = createKitchenServer();
    const { queryClient } = renderDishCatalogPage(fetchMock);
    const button = await findFavoriteButton();

    const staleResponse = server.dishesResponse();
    const held: Array<(res: Response) => void> = [];
    server.heldDishReads = held;
    void queryClient.invalidateQueries({ queryKey: KITCHEN_DISHES_QUERY_KEY });
    await waitFor(() => expect(held).toHaveLength(1));
    server.heldDishReads = null;

    await userEvent.setup().click(button);
    await screen.findByRole("status");
    await act(async () => {
      held[0]?.(staleResponse);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(button).toHaveAttribute("aria-pressed", "true");
  });

  it("bỏ thông báo thành công cũ khi lượt sau lỗi", async () => {
    const { server, fetchMock } = createKitchenServer();
    renderDishCatalogPage(fetchMock);
    const button = await findFavoriteButton();
    const user = userEvent.setup();
    await user.click(button);
    await screen.findByRole("status");

    server.putMode = "fail";
    await user.click(button);
    await screen.findByRole("alert");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("báo nhà đã đổi khi hồ sơ bếp không còn lúc lưu", async () => {
    const { server, fetchMock } = createKitchenServer();
    renderDishCatalogPage(fetchMock);
    const button = await findFavoriteButton();
    server.profileMode = "missing";
    await userEvent.setup().click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nhà đang xem vừa thay đổi.",
    );
    expect(server.commandIds).toHaveLength(0);
  });

  it("báo lỗi và cho tải lại khi hồ sơ bếp tải hỏng", async () => {
    const { server, fetchMock } = createKitchenServer();
    server.profileMode = "fail";
    renderDishCatalogPage(fetchMock);
    const retry = await screen.findByRole("button", { name: /thử lại/i });
    server.profileMode = "ok";
    await userEvent.setup().click(retry);
    expect(await findFavoriteButton()).toBeInTheDocument();
  });
});
