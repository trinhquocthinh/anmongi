import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../shared/api/ApiError";
import { appHttpClient } from "./apiClient";
import { NetworkError } from "../shared/api/NetworkError";
import { computeEffectiveGateLevel } from "../shared/utils/gate/computeEffectiveGateLevel";
import { refreshKitchenStatus } from "../shared/utils/gate/refreshKitchenStatus";
import { createQueryClient } from "./queryClient";
import { useKitchenStatus } from "./useKitchenStatus";

function createStatusPayload(gateV1Level: 0 | 1 | 2 | 3 | 4 = 0) {
  return {
    hasKitchenProfile: true,
    householdStatus: "ACTIVE" as const,
    gateV1Level,
    plannedDishCount: 0,
    openDefrostReminder: null,
  };
}

function StatusProbe({ feBuiltLevel }: { feBuiltLevel?: number }) {
  const { effectiveGateLevel, status, gateDowngradeMessage } = useKitchenStatus(
    feBuiltLevel === undefined ? undefined : { feBuiltLevel },
  );

  return (
    <div>
      <span data-testid="level">{effectiveGateLevel}</span>
      <span data-testid="profile">
        {status ? String(status.hasKitchenProfile) : "loading"}
      </span>
      {gateDowngradeMessage ? (
        <div role="status">{gateDowngradeMessage}</div>
      ) : null}
    </div>
  );
}

describe("computeEffectiveGateLevel và createQueryClient", () => {
  it("tính đúng effectiveGateLevel là min(feBuiltLevel, statusLevel ?? 0)", () => {
    expect(computeEffectiveGateLevel(0, 3)).toBe(0);
    expect(computeEffectiveGateLevel(2, 1)).toBe(1);
    expect(computeEffectiveGateLevel(2, 4)).toBe(2);
    expect(computeEffectiveGateLevel(2, null)).toBe(0);
    expect(computeEffectiveGateLevel(2, undefined)).toBe(0);
  });

  it("cấu hình retry và staleTime đúng quy định trong createQueryClient", () => {
    const client = createQueryClient();
    const defaults = client.getDefaultOptions();

    expect(defaults.queries?.refetchOnWindowFocus).toBe(false);
    expect(defaults.queries?.staleTime).toBe(30_000);
    expect(defaults.mutations?.retry).toBe(false);

    const retry = defaults.queries?.retry;
    expect(typeof retry).toBe("function");
    if (typeof retry === "function") {
      const api400 = new ApiError({
        status: 400,
        code: "ERR_VALIDATION",
        message: "Lỗi",
        requestId: null,
      });
      const api503 = new ApiError({
        status: 503,
        code: "ERR_UNAVAILABLE",
        message: "Bảo trì",
        requestId: null,
      });
      const networkError = new NetworkError();

      expect(retry(0, api400)).toBe(false);
      expect(retry(0, api503)).toBe(true);
      expect(retry(1, api503)).toBe(true);
      expect(retry(2, api503)).toBe(false);
      expect(retry(0, networkError)).toBe(true);
      expect(retry(1, networkError)).toBe(true);
      expect(retry(2, networkError)).toBe(false);
    }
  });
});

describe("useKitchenStatus", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("tải khi khởi chạy, làm mới khi gọi refreshKitchenStatus và tôn trọng ngưỡng 60 giây khi visibilitychange", async () => {
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => {
        return new Response(JSON.stringify(createStatusPayload(2)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      });

    const queryClient = createQueryClient();
    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <StatusProbe feBuiltLevel={2} />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("level")).toHaveTextContent("2");
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      await refreshKitchenStatus(queryClient);
    });
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });

    now += 30_000;
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    now += 31_000;
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(3);
    });

    unmount();
    now += 70_000;
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it("gộp nhiều 404 dồn dập thành một lượt gọi và chỉ hiện thông báo khi effectiveGateLevel giảm", async () => {
    let statusCalls = 0;
    let resolveDelayedStatus: ((res: Response) => void) | null = null;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/status") {
        statusCalls += 1;
        if (statusCalls === 1) {
          return new Response(JSON.stringify(createStatusPayload(2)), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (statusCalls === 2) {
          return await new Promise<Response>((resolve) => {
            resolveDelayedStatus = resolve;
          });
        }
        return new Response(JSON.stringify(createStatusPayload(1)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response(
        JSON.stringify({
          error: {
            code: "ERR_NOT_FOUND",
            message: "Không tìm thấy.",
            requestId: "12345678-1234-4123-8123-123456789012",
          },
        }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      );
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

    await act(async () => {
      await Promise.allSettled([
        appHttpClient({ path: "/api/v1/kitchen/pantry", schema: null }),
        appHttpClient({ path: "/api/v1/kitchen/pantry", schema: null }),
        appHttpClient({ path: "/api/v1/kitchen/pantry", schema: null }),
      ]);
    });

    expect(statusCalls).toBe(2);

    await act(async () => {
      resolveDelayedStatus?.(
        new Response(JSON.stringify(createStatusPayload(2)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    await act(async () => {
      await Promise.allSettled([
        appHttpClient({ path: "/api/v1/kitchen/pantry", schema: null }),
      ]);
    });

    await waitFor(() => {
      expect(screen.getByTestId("level")).toHaveTextContent("1");
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Tính năng này tạm đóng trong phiên bản hiện tại",
    );
  });
});
