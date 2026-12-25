import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyInitialLargeText, useLargeText } from "./useLargeText";

function LargeTextProbe() {
  const { isLargeText, toggleLargeText } = useLargeText();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLargeText}
      onClick={toggleLargeText}
    >
      Chữ lớn
    </button>
  );
}

describe("useLargeText", () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-text-size");
    vi.restoreAllMocks();
  });

  it("áp thuộc tính data-text-size trước khi vẽ và lưu trạng thái vào localStorage", async () => {
    localStorage.setItem("anmongi.largeText", "1");
    applyInitialLargeText();
    expect(document.documentElement.getAttribute("data-text-size")).toBe(
      "large",
    );

    const user = userEvent.setup();
    render(<LargeTextProbe />);

    const toggle = screen.getByRole("switch", { name: "Chữ lớn" });
    expect(toggle).toHaveAttribute("aria-checked", "true");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(localStorage.getItem("anmongi.largeText")).toBeNull();
    expect(document.documentElement.getAttribute("data-text-size")).toBeNull();

    await user.click(toggle);
    expect(localStorage.getItem("anmongi.largeText")).toBe("1");
    expect(document.documentElement.getAttribute("data-text-size")).toBe(
      "large",
    );
  });

  it("không văng lỗi khi localStorage bị chặn", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Blocked");
    });

    expect(() => applyInitialLargeText()).not.toThrow();

    const user = userEvent.setup();
    render(<LargeTextProbe />);
    await act(async () => {
      await user.click(screen.getByRole("switch", { name: "Chữ lớn" }));
    });
    expect(document.documentElement.getAttribute("data-text-size")).toBe(
      "large",
    );
  });
});
