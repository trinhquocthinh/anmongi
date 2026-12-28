import { createPantryLotBatchSchema } from "@trinhquocthinh/contracts";
import type { PropsWithChildren } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import {
  jsonRes,
  makePantryFetch,
  makePantryApi,
  makeTestLot,
} from "../../../../test/pantryTestHelpers";
import { DEFROST_REMINDER_QUERY_KEY } from "../../../shared/constants/defrostReminderQueryKey";
import type { PantryBasket } from "../domain/pantryBasket";
import {
  PANTRY_LOTS_QUERY_KEY,
  PANTRY_USE_SOON_QUERY_KEY,
} from "./pantryLotsPort";
import { useStorePantryBasket } from "./useStorePantryBasket";

const basket: PantryBasket = [
  {
    id: "line-1",
    label: "Thịt heo",
    isLabelEdited: false,
    product: null,
    candidates: [],
    categoryCode: "RAW_MEAT_SEAFOOD",
    storageZone: "CHILLER",
    lotSize: "SINGLE_MEAL",
    packageExpiryDate: null,
  },
];
const response = { createdLots: [makeTestLot()], openDefrostReminder: null };

function setup(fetchMock = makePantryFetch()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const cancel = vi.spyOn(queryClient, "cancelQueries");
  const api = makePantryApi(fetchMock);
  function wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }
  return {
    ...renderHook(() => useStorePantryBasket(api), { wrapper }),
    invalidate,
    cancel,
  };
}

function batchFetch() {
  return vi.fn<typeof fetch>().mockResolvedValue(jsonRes(200, response));
}

function readBodies(fetchMock: ReturnType<typeof batchFetch>) {
  return fetchMock.mock.calls.map(([url, init]) => {
    expect(url).toBe("/api/v1/kitchen/pantry-lots/batch");
    expect(init?.method).toBe("POST");
    return createPantryLotBatchSchema.parse(JSON.parse(String(init?.body)));
  });
}

it("[SPEC-013] TC-154 lỗi mạng rồi thử lại giữ mã lệnh và nội dung", async () => {
  const fetchMock = batchFetch().mockRejectedValueOnce(
    new TypeError("offline"),
  );
  const { result } = setup(fetchMock);
  await act(async () => {
    expect(await result.current.submitBasket(basket)).toBeNull();
  });
  expect(result.current.errorMessage).toBeTruthy();
  await act(async () => {
    expect(await result.current.submitBasket(basket)).toEqual(response);
  });
  const bodies = readBodies(fetchMock);
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toEqual(bodies[0]);
  expect(bodies[0]?.items).toEqual([
    {
      label: "Thịt heo",
      productCode: null,
      categoryCode: "RAW_MEAT_SEAFOOD",
      storageZone: "CHILLER",
      lotSize: "SINGLE_MEAL",
      packageExpiryDate: null,
    },
  ]);
  expect(result.current.errorMessage).toBeNull();
});

it("[SPEC-013] TC-154 đổi ngăn sau lỗi mạng tạo mã lệnh mới", async () => {
  const fetchMock = batchFetch().mockRejectedValueOnce(
    new TypeError("offline"),
  );
  const { result } = setup(fetchMock);
  await act(async () => {
    await result.current.submitBasket(basket);
  });
  await act(async () => {
    await result.current.submitBasket(
      basket.map((line) => ({ ...line, storageZone: "FREEZER" })),
    );
  });
  const bodies = readBodies(fetchMock);
  expect(bodies[1]?.clientCommandId).not.toBe(bodies[0]?.clientCommandId);
});

it("[SPEC-013] TC-154 hai lần gửi liền nhau chỉ tạo một yêu cầu", async () => {
  let resolve!: (value: Response) => void;
  const fetchMock = vi.fn<typeof fetch>(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const { result } = setup(fetchMock);
  let pending!: ReturnType<typeof result.current.submitBasket>;
  await act(async () => {
    pending = result.current.submitBasket(basket);
    expect(await result.current.submitBasket(basket)).toBeNull();
  });
  expect(result.current.isSubmitting).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await act(async () => {
    resolve(jsonRes(200, response));
    await pending;
  });
  expect(result.current.isSubmitting).toBe(false);
});

it("[SPEC-013] TC-153 ERR_VALIDATION trả null, xóa lỗi và cho sửa giỏ gửi lại", async () => {
  const fetchMock = batchFetch().mockResolvedValueOnce(
    jsonRes(400, {
      error: { code: "ERR_VALIDATION", message: "Dữ liệu không hợp lệ" },
    }),
  );
  const { result } = setup(fetchMock);
  await act(async () => {
    expect(await result.current.submitBasket(basket)).toBeNull();
  });
  expect(result.current.errorMessage).toBeTruthy();
  act(() => {
    result.current.resetError();
  });
  expect(result.current.errorMessage).toBeNull();
  await act(async () => {
    expect(
      await result.current.submitBasket(
        basket.map((line) => ({ ...line, label: "Thịt bò" })),
      ),
    ).toEqual(response);
  });
  expect(result.current.isSubmitting).toBe(false);
});

it.each(["ERR_VALIDATION", "ERR_COMMAND_EXPIRED", "ERR_COMMAND_ID_CONFLICT"])(
  "[SPEC-013] TC-154 %s bỏ mã lệnh bị từ chối dù nội dung chưa đổi",
  async (code) => {
    const fetchMock = batchFetch().mockResolvedValueOnce(
      jsonRes(400, { error: { code, message: code } }),
    );
    const { result } = setup(fetchMock);
    await act(async () => {
      await result.current.submitBasket(basket);
    });
    await act(async () => {
      await result.current.submitBasket(basket);
    });
    const bodies = readBodies(fetchMock);
    expect(bodies[1]?.clientCommandId).not.toBe(bodies[0]?.clientCommandId);
  },
);

it.each([true, false])(
  "[SPEC-013] TC-154 thành công=%s đều tải lại ba nhóm dữ liệu",
  async (success) => {
    const fetchMock = batchFetch();
    if (!success) fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    const { result, invalidate, cancel } = setup(fetchMock);
    await act(async () => {
      await result.current.submitBasket(basket);
    });
    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledTimes(3);
    });
    for (const queryKey of [
      PANTRY_LOTS_QUERY_KEY,
      PANTRY_USE_SOON_QUERY_KEY,
      DEFROST_REMINDER_QUERY_KEY,
    ]) {
      expect(cancel).toHaveBeenCalledWith({ queryKey });
      expect(invalidate).toHaveBeenCalledWith({ queryKey });
    }
  },
);

it("[SPEC-013] TC-154 helper trả batch hợp lệ và thành công xóa lệnh cũ", async () => {
  const fetchMock = makePantryFetch();
  const { result } = setup(fetchMock);
  await act(async () => {
    expect(await result.current.submitBasket(basket)).toMatchObject({
      createdLots: [{ label: "Thịt heo" }],
    });
  });
  await act(async () => {
    await result.current.submitBasket(basket);
  });
  const bodies = readBodies(fetchMock);
  expect(bodies[1]?.clientCommandId).not.toBe(bodies[0]?.clientCommandId);
});
