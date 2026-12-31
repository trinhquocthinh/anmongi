import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ApiError } from "../../shared/api/ApiError";
import { reloadPage } from "./reloadPage";

const WELCOME_RELOAD_KEY = "anmongi.welcomeReload";

interface UseReloadToWelcomeOptions {
  error: unknown;
  hasSession: boolean;
}

export function useReloadToWelcome({
  error,
  hasSession,
}: UseReloadToWelcomeOptions): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (hasSession) {
      try {
        window.sessionStorage.removeItem(WELCOME_RELOAD_KEY);
      } catch {
        // Bỏ qua khi trình duyệt chặn sessionStorage.
      }
      return;
    }

    if (!(error instanceof ApiError) || error.status !== 401) {
      return;
    }

    // Trang đã có dữ liệu thì người dùng có thể đang nhập dở, dù status chưa về.
    const hasLoadedData = queryClient
      .getQueryCache()
      .getAll()
      .some((query) => query.state.data !== undefined);
    if (hasLoadedData) {
      return;
    }

    // Đặt khóa trước khi tải lại để chống vòng lặp nếu cookie không tự xóa.
    try {
      if (window.sessionStorage.getItem(WELCOME_RELOAD_KEY) !== null) {
        return;
      }
      window.sessionStorage.setItem(WELCOME_RELOAD_KEY, "1");
    } catch {
      // Không ghi được khóa chống lặp thì giữ dải S91 thay vì tải lại.
      return;
    }

    reloadPage();
  }, [error, hasSession, queryClient]);
}
