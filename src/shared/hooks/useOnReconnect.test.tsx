import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { NetworkError } from "../api/NetworkError";
import { useReconnectErrorState } from "./useOnReconnect";

it("online và lỗi mới trong cùng batch: chỉ xóa lỗi cũ", () => {
  const { result } = renderHook(() =>
    useReconnectErrorState<string | null>(null),
  );
  act(() => result.current[1]("Lỗi cũ", new NetworkError()));
  act(() => {
    window.dispatchEvent(new Event("online"));
    result.current[1]("Lỗi mới", new NetworkError());
  });
  expect(result.current[0]).toBe("Lỗi mới");
  act(() => window.dispatchEvent(new Event("online")));
  expect(result.current[0]).toBeNull();
});

it("online giữ lỗi nghiệp vụ dù câu chữ giống thông báo mất mạng", () => {
  const { result } = renderHook(() =>
    useReconnectErrorState<string | null>(null),
  );
  act(() => result.current[1]("Bạn đang mất kết nối", new Error("Nghiệp vụ")));
  act(() => window.dispatchEvent(new Event("online")));
  expect(result.current[0]).toBe("Bạn đang mất kết nối");
});
