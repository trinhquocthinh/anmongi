import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { refreshKitchenStatus } from "../shared/utils/gate/refreshKitchenStatus";
import { createQueryClient } from "./queryClient";
import { useKitchenStatus } from "./useKitchenStatus";

function createStatusPayload(gateV1Level: number) {
  return {
    hasKitchenProfile: true,
    householdStatus: "ACTIVE",
    gateV1Level,
    plannedDishCount: 0,
    openDefrostReminder: null,
  };
}

function StatusProbe({ feBuiltLevel }: { feBuiltLevel: number }) {
  const { effectiveGateLevel, gateDowngradeMessage } = useKitchenStatus({
    feBuiltLevel,
  });
  return (
    <>
      <span data-testid="level">{effectiveGateLevel}</span>
      {gateDowngradeMessage ? (
        <p role="status">{gateDowngradeMessage}</p>
      ) : null}
    </>
  );
}

describe("useKitchenStatus: làm mới sau lỗi và mở lại mức", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("gọi lại khi quay về ứng dụng nếu lượt tải đầu bị lỗi", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(createStatusPayload(1)), { status: 200 }),
      );
    render(
      <QueryClientProvider client={createQueryClient()}>
        <StatusProbe feBuiltLevel={2} />
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
    await act(async () => {
      await Promise.resolve();
    });

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("level")).toHaveTextContent("1");
    });
  });

  it("ẩn thông báo tạm đóng khi mức mở lại", async () => {
    const levels = [2, 1, 2] as const;
    let call = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      const level = levels[call] ?? 2;
      call += 1;
      return new Response(JSON.stringify(createStatusPayload(level)), {
        status: 200,
      });
    });
    const queryClient = createQueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <StatusProbe feBuiltLevel={2} />
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId("level")).toHaveTextContent("2");
    });

    await act(() => refreshKitchenStatus(queryClient));
    expect(await screen.findByRole("status")).toBeInTheDocument();

    await act(() => refreshKitchenStatus(queryClient));
    await waitFor(() => {
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });
  });
});
