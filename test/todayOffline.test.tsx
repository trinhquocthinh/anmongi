import { onlineManager } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  createTodayFetchMock,
  renderKitchenTodayPage,
} from "./kitchenTodayTestHelpers";

afterEach(() => {
  onlineManager.setOnline(true);
});

it("Hôm nay có khung chờ khi query pending/paused, không hiện bếp rỗng", () => {
  onlineManager.setOnline(false);
  const fetchMock = vi.fn(createTodayFetchMock());
  const { queryClient } = renderKitchenTodayPage(fetchMock);
  expect(
    screen.getByLabelText("Đang tải việc bếp hôm nay"),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("Hôm nay bếp nhà chưa có việc gấp."),
  ).not.toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
  queryClient.clear();
});
