import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LogoutButton } from "./LogoutButton";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("LogoutButton", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("gửi DELETE /api/v1/sessions/current, vô hiệu hóa khi đang gửi, không xóa localStorage và chuyển về / khi thành công", async () => {
    localStorage.setItem("anmongi.largeText", "1");
    let resolveFetch: ((response: Response) => void) | undefined;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const replaceSpy = vi.fn();

    render(<LogoutButton label="Đăng xuất" onRedirect={replaceSpy} />);
    const user = userEvent.setup();
    const button = screen.getByRole("button", { name: "Đăng xuất" });

    await user.click(button);
    expect(button).toBeDisabled();

    await user.click(button);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/sessions/current",
      expect.objectContaining({ method: "DELETE", credentials: "same-origin" }),
    );

    resolveFetch?.(jsonResponse(200, { endSessionUrl: null }));

    await waitFor(() => {
      expect(replaceSpy).toHaveBeenCalledWith("/");
    });
    expect(localStorage.getItem("anmongi.largeText")).toBe("1");
  });

  it("chuyển về / cả khi máy chủ trả về 401", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(401, {
        error: {
          code: "ERR_UNAUTHENTICATED",
          message: "Bạn cần đăng nhập lại.",
          requestId: "12345678-1234-4123-8123-123456789012",
        },
      }),
    );
    const replaceSpy = vi.fn();

    render(<LogoutButton label="Đăng xuất" onRedirect={replaceSpy} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Đăng xuất" }));

    await waitFor(() => {
      expect(replaceSpy).toHaveBeenCalledWith("/");
    });
  });

  it("giữ nguyên trang, hiện role=alert và cho bấm lại khi gặp lỗi khác", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse(503, {
          error: {
            code: "ERR_UNAVAILABLE",
            message: "Máy chủ tạm bận.",
            requestId: "12345678-1234-4123-8123-123456789012",
          },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const replaceSpy = vi.fn();

    render(<LogoutButton label="Đăng xuất" onRedirect={replaceSpy} />);
    const user = userEvent.setup();
    const button = screen.getByRole("button", { name: "Đăng xuất" });

    await user.click(button);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/famizi đang bảo trì/i);
    expect(replaceSpy).not.toHaveBeenCalled();
    expect(button).not.toBeDisabled();

    await user.click(button);
    await waitFor(() => {
      expect(replaceSpy).toHaveBeenCalledWith("/");
    });
  });
});
