import {
  onlineManager,
  QueryClientProvider,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NetworkError } from "../shared/api/NetworkError";
import { createQueryClient } from "./queryClient";

afterEach(() => {
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
});

it("khởi động offline: query pending/paused rồi tự tải khi online", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  onlineManager.setOnline(true);
  const client = createQueryClient();
  const load = vi.fn(async () => "Có dữ liệu");
  const { result, unmount } = renderHook(
    () => useQuery({ queryKey: ["startup"], queryFn: load }),
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  try {
    expect(result.current.status).toBe("pending");
    expect(result.current.fetchStatus).toBe("paused");
    expect(load).not.toHaveBeenCalled();
    act(() => window.dispatchEvent(new Event("online")));
    await waitFor(() => expect(result.current.data).toBe("Có dữ liệu"));
    expect(load).toHaveBeenCalledTimes(1);
  } finally {
    unmount();
    client.clear();
  }
});

it("lưu khi đang mất mạng: báo lỗi ngay, không treo rồi tự gửi khi có mạng", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const client = createQueryClient();
  const save = vi.fn(async () => {
    throw new NetworkError();
  });
  const { result, unmount } = renderHook(
    () => useMutation({ mutationFn: save }),
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  try {
    act(() => result.current.mutate());
    await waitFor(() => expect(result.current.isError).toBe(true));
    act(() => window.dispatchEvent(new Event("online")));
    expect(save).toHaveBeenCalledTimes(1);
  } finally {
    unmount();
    client.clear();
  }
});
