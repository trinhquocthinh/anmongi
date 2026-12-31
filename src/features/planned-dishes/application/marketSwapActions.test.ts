import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { invalidateAfterSwap } from "./marketSwapActions";

describe("marketSwapActions.invalidateAfterSwap", () => {
  it("làm mới truy vấn danh sách đi chợ sau khi đổi món", async () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    await invalidateAfterSwap(queryClient);

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["kitchen", "shopping-list"],
    });
  });
});
