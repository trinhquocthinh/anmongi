import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  jsonResponse,
  makeDish,
  makeQueue,
  makeSuggestionItem,
  makeSuggestionResponse,
  MEMBER_ID_A,
  MEMBER_ID_B,
  renderPlannedDishesPage,
  TEST_REQUEST_ID,
} from "../../../../../../test/plannedDishesTestHelpers";

describe("PlannedDishesPage — Gợi ý, bộ lọc, giới hạn 7 món và trạng thái lỗi", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hiện đủ 3 mức PrepTag + chưa gắn nhãn, không ẩn MISMATCH (có tên người và nhãn thiếu) và tối đa 3 lý do", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
        return jsonResponse(200, makeQueue());
      }
      return jsonResponse(
        200,
        makeSuggestionResponse({
          items: [
            makeSuggestionItem({
              dish: makeDish({
                id: "dish_seed_canh_bi",
                name: "Canh bí đỏ",
                role: "SIDE_SOUP_VEG",
                cookMethod: "SOUP",
              }),
              prepFitTier: "FITS_ALL",
              reasons: [
                { code: "R1", text: "Lý do 1" },
                { code: "R2", text: "Lý do 2" },
                { code: "R3", text: "Lý do 3" },
                { code: "R4", text: "Lý do 4 bị ẩn" },
              ],
              missingIngredientsToBuy: [
                { ingredientId: "ing_bi", label: "Bí đỏ" },
              ],
            }),
            makeSuggestionItem({
              dish: makeDish({
                id: "dish_seed_thit_kho",
                name: "Thịt kho trứng",
                cookMethod: "BRAISE",
              }),
              prepFitTier: "ADJUSTABLE",
              prepAdjustmentTips: [
                {
                  tag: "MILD",
                  tip: "Nêm nhạt hơn cho bé",
                  forMembers: [MEMBER_ID_A],
                },
              ],
            }),
            makeSuggestionItem({
              dish: makeDish({
                id: "dish_seed_ga_xao",
                name: "Gà xào sả ớt",
                cookMethod: "STIR_FRY",
              }),
              prepFitTier: "MISMATCH",
              prepMismatches: [
                {
                  memberId: MEMBER_ID_A,
                  displayName: "Bà ngoại",
                  missingTag: "SOFT",
                },
                {
                  memberId: MEMBER_ID_A,
                  displayName: "Bà ngoại",
                  missingTag: "NON_SPICY",
                },
                {
                  memberId: MEMBER_ID_B,
                  displayName: "Bé Na",
                  missingTag: "MILD",
                },
              ],
            }),
            makeSuggestionItem({
              dish: makeDish({
                id: "dish_seed_tu_them",
                name: "Món nhà tự thêm",
                cookMethod: null,
              }),
              prepFitTier: null,
              untaggedCustom: true,
            }),
          ],
        }),
      );
    });

    renderPlannedDishesPage(fetchMock);
    expect(await screen.findByText("Canh bí đỏ")).toBeInTheDocument();
    expect(screen.getByText("Hợp cả nhà")).toBeInTheDocument();
    expect(screen.getByText("Chỉnh chút là hợp")).toBeInTheDocument();
    expect(screen.getByText("Nêm nhạt hơn cho bé")).toBeInTheDocument();
    expect(screen.getByText("Gà xào sả ớt")).toBeInTheDocument();
    expect(
      screen.getByText("Chưa hợp với Bà ngoại, Bé Na"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Bà ngoại: Mềm, Không cay/)).toBeInTheDocument();
    expect(screen.getByText(/Bé Na: Nhạt/)).toBeInTheDocument();
    expect(screen.getByText("Chưa gắn nhãn")).toBeInTheDocument();
    expect(screen.getByText("Lý do 1")).toBeInTheDocument();
    expect(screen.getByText("Lý do 3")).toBeInTheDocument();
    expect(screen.queryByText("Lý do 4 bị ẩn")).not.toBeInTheDocument();
    expect(screen.getByText("Cần mua: Bí đỏ")).toBeInTheDocument();
    expect(
      screen.queryByText("Server disclaimer should not be used"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Mục 'không ăn' thể hiện sở thích ăn uống/),
    ).toBeInTheDocument();
  });

  it("bấm Hiện thêm N món có người không ăn gửi includeDisliked=true, hiện người không ăn và ẩn lại được", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
        return jsonResponse(200, makeQueue());
      }
      if (url.includes("includeDisliked=true")) {
        return jsonResponse(
          200,
          makeSuggestionResponse({
            hiddenDislikedCount: 0,
            items: [
              makeSuggestionItem({
                dish: makeDish({ id: "dish_seed_ca_kho", name: "Cá kho tộ" }),
              }),
              makeSuggestionItem({
                dish: makeDish({
                  id: "dish_seed_kho_qua",
                  name: "Canh khổ qua",
                }),
                hasDislikedMember: true,
                dislikedByMembers: [
                  { memberId: MEMBER_ID_A, displayName: "Bé Na" },
                ],
              }),
            ],
          }),
        );
      }
      return jsonResponse(
        200,
        makeSuggestionResponse({
          hiddenDislikedCount: 2,
          items: [
            makeSuggestionItem({
              dish: makeDish({ id: "dish_seed_ca_kho", name: "Cá kho tộ" }),
            }),
          ],
        }),
      );
    });

    renderPlannedDishesPage(fetchMock);
    const showBtn = await screen.findByRole("button", {
      name: "Hiện thêm 2 món có người không ăn",
    });
    await user.click(showBtn);

    expect(await screen.findByText("Canh khổ qua")).toBeInTheDocument();
    expect(screen.getByText("Không ăn: Bé Na")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Ẩn món có người không ăn" }),
    );
    await waitFor(() =>
      expect(screen.queryByText("Canh khổ qua")).not.toBeInTheDocument(),
    );
  });

  it("hiện trạng thái rỗng, phần lỗi không chặn phần kia, isReadOnly và lọc vai món gửi đúng query", async () => {
    const user = userEvent.setup();
    const suggestionUrls: string[] = [];
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("/api/v1/kitchen/planned-dishes")) {
        return jsonResponse(500, {
          error: {
            code: "ERR_INTERNAL",
            message: "Lỗi",
            requestId: TEST_REQUEST_ID,
          },
        });
      }
      suggestionUrls.push(url);
      return jsonResponse(
        200,
        makeSuggestionResponse({
          hiddenDislikedCount: 1,
          items: [
            makeSuggestionItem({
              dish: makeDish({
                id: "dish_seed_rau_muong",
                name: "Rau muống xào",
              }),
            }),
          ],
        }),
      );
    });

    renderPlannedDishesPage(fetchMock, { isReadOnly: true });
    expect(await screen.findByText("Rau muống xào")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Thêm Rau muống xào/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Hiện thêm 1 món có người không ăn" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Canh / Rau" }));
    await waitFor(() =>
      expect(
        suggestionUrls.some(
          (u) =>
            u.includes("role=SIDE_SOUP_VEG") &&
            u.includes("includeDisliked=false"),
        ),
      ).toBe(true),
    );
    expect(
      screen.getByRole("radio", { name: "Giải cứu tủ lạnh" }),
    ).toBeInTheDocument();
  });
});
