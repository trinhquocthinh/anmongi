import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PageTopNotices } from "./PlannedDishesParts";

const noticeProps = {
  isQueueFull: false,
  queueFullNoticeId: "queue-full-notice",
  bannerError: null,
  canRetryBanner: false,
  onRetryBanner: () => {},
};
const statusText = "Đã đổi Món số 1 thành 4 phần";

function notices(id: number) {
  return <PageTopNotices {...noticeProps} status={{ id, text: statusText }} />;
}

describe("PlannedDishesPage — Thông báo thành công", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("giữ thông báo trong 6 giây rồi tự ẩn", () => {
    render(notices(1));
    expect(screen.getByRole("status")).toHaveTextContent(statusText);
    act(() => vi.advanceTimersByTime(5999));
    expect(screen.getByRole("status")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("tính lại 6 giây khi status.id đổi dù nội dung giống hệt", () => {
    const { rerender } = render(notices(1));
    act(() => vi.advanceTimersByTime(5000));
    rerender(notices(2));
    act(() => vi.advanceTimersByTime(5999));
    expect(screen.getByRole("status")).toHaveTextContent(statusText);
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("hiện lại thông báo đã ẩn khi nhận status.id mới cùng nội dung", () => {
    const { rerender } = render(notices(1));
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    rerender(notices(2));
    expect(screen.getByRole("status")).toHaveTextContent(statusText);
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("không tính lại thời gian khi render lại cùng status.id", () => {
    const { rerender } = render(notices(1));
    act(() => vi.advanceTimersByTime(5000));
    rerender(notices(1));
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("dọn timer khi unmount", () => {
    const { unmount } = render(notices(1));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
