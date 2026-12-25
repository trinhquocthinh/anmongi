import {
  QueryClientProvider,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../shared/api/ApiError";
import { KITCHEN_STATUS_QUERY_KEY } from "../shared/constants/kitchenStatusQueryKey";
import { createQueryClient } from "./queryClient";
import { useKitchenStatus } from "./useKitchenStatus";

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function createNotMemberError(): ApiError {
  return new ApiError({
    status: 403,
    code: "ERR_NOT_HOUSEHOLD_MEMBER",
    message: "Tài khoản hiện không thuộc hộ gia đình này.",
    requestId: "11111111-1111-4111-8111-111111111111",
  });
}

function Probe({ triggerQuery }: { triggerQuery: boolean }) {
  const { isNotHouseholdMember } = useKitchenStatus();
  const profileQuery = useQuery({
    queryKey: ["kitchen", "profile"],
    enabled: triggerQuery,
    staleTime: 0,
    queryFn: async () => {
      throw createNotMemberError();
    },
  });
  const saveMutation = useMutation({
    mutationFn: async () => {
      throw createNotMemberError();
    },
  });

  return (
    <div>
      <span data-testid="not-member">{String(isNotHouseholdMember)}</span>
      <span data-testid="profile-err">{String(profileQuery.isError)}</span>
      <button
        type="button"
        onClick={() => {
          saveMutation.mutate();
        }}
      >
        Mutate
      </button>
    </div>
  );
}

describe("Xóa cache khi rời hộ (ERR_NOT_HOUSEHOLD_MEMBER)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("gọi refreshKitchenStatus khi query/mutation khác status gặp ERR_NOT_HOUSEHOLD_MEMBER, xóa cache kitchen trừ status và không lặp", async () => {
    let statusCalls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/v1/kitchen/status") {
        statusCalls += 1;
        if (statusCalls === 1) {
          return jsonRes(200, {
            hasKitchenProfile: true,
            householdStatus: "ACTIVE",
            gateV1Level: 0,
            plannedDishCount: 0,
            openDefrostReminder: null,
          });
        }
        return jsonRes(403, {
          error: {
            code: "ERR_NOT_HOUSEHOLD_MEMBER",
            message: "Tài khoản hiện không thuộc hộ gia đình này.",
            requestId: "11111111-1111-4111-8111-111111111111",
          },
        });
      }
      return jsonRes(200, {});
    });

    const queryClient = createQueryClient();
    queryClient.setQueryData(["kitchen", "dishes"], { dishes: [] });
    queryClient.setQueryData(["kitchen", "profile"], { profile: null });

    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <Probe triggerQuery={false} />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(statusCalls).toBe(1);
    });
    expect(queryClient.getQueryData(["kitchen", "dishes"])).toBeDefined();

    rerender(
      <QueryClientProvider client={queryClient}>
        <Probe triggerQuery={true} />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("not-member")).toHaveTextContent("true");
    });

    expect(queryClient.getQueryData(["kitchen", "dishes"])).toBeUndefined();
    expect(queryClient.getQueryData(["kitchen", "profile"])).toBeUndefined();
    expect(queryClient.getQueryState(KITCHEN_STATUS_QUERY_KEY)).toBeDefined();

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(statusCalls).toBe(2);
  });
});
