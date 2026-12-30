import { useCallback, useEffect, useState, type SetStateAction } from "react";
import { NetworkError } from "../api/NetworkError";

export function useOnReconnect(onReconnect: () => void) {
  useEffect(() => {
    window.addEventListener("online", onReconnect);
    return () => window.removeEventListener("online", onReconnect);
  }, [onReconnect]);
}

// Giữ nguồn lỗi cùng giá trị trong một state: lỗi đến sau sự kiện online
// không bị lượt xóa đã xếp hàng trước đó ghi đè.
export function useReconnectErrorState<T>(initial: T) {
  const [state, setState] = useState({
    value: initial,
    source: null as unknown,
  });
  const setValue = useCallback(
    (next: SetStateAction<T>, source: unknown = null) => {
      setState((prev) => ({
        value:
          typeof next === "function"
            ? (next as (value: T) => T)(prev.value)
            : next,
        source,
      }));
    },
    [],
  );
  useOnReconnect(() => {
    setState((prev) =>
      prev.source instanceof NetworkError
        ? { value: initial, source: null }
        : prev,
    );
  });
  return [state.value, setValue] as const;
}
