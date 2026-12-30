import { describe, expect, it, vi } from "vitest";
import { jsonRes } from "../../../../test/dishCatalogTestHelpers";
import { makeTestLot } from "../../../../test/pantryTestHelpers";
import { createHttpClient } from "../../../shared/api/httpClient";
import { createDishCatalogApi } from "./dishCatalogApi";

describe("dishCatalogApi.getOpenPantryIngredientIds", () => {
  it("chỉ lấy nguyên liệu đang dùng được và bỏ qua lô REVIEW, USED_UP, DISCARDED", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonRes(200, {
        lots: [
          makeTestLot({
            id: "11111111-1111-4111-8111-111111111101",
            ingredientId: "ing_stored",
            label: "Thịt heo",
            derivedStatus: "STORED",
          }),
          makeTestLot({
            id: "11111111-1111-4111-8111-111111111102",
            ingredientId: "ing_use_soon",
            label: "Cá lóc",
            derivedStatus: "USE_SOON",
          }),
          makeTestLot({
            id: "11111111-1111-4111-8111-111111111103",
            ingredientId: "ing_review_only",
            label: "Rau cải",
            derivedStatus: "REVIEW",
          }),
          makeTestLot({
            id: "11111111-1111-4111-8111-111111111104",
            ingredientId: "ing_used",
            label: "Trứng",
            derivedStatus: "USED_UP",
          }),
          makeTestLot({
            id: "11111111-1111-4111-8111-111111111105",
            ingredientId: "ing_discarded",
            label: "Đậu hũ",
            derivedStatus: "DISCARDED",
          }),
        ],
      }),
    );

    const api = createDishCatalogApi(createHttpClient({ fetch: fetchMock }));
    const ids = await api.getOpenPantryIngredientIds?.();

    expect(ids).toBeDefined();
    expect(ids?.has("ing_stored")).toBe(true);
    expect(ids?.has("ing_use_soon")).toBe(true);
    expect(ids?.has("ing_review_only")).toBe(false);
    expect(ids?.has("ing_used")).toBe(false);
    expect(ids?.has("ing_discarded")).toBe(false);
  });
});
