import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  readRouteNotice,
  type RouteNotice,
} from "../../../../../shared/utils/routeNotice";
import type { useKitchenToday } from "../../../application/useKitchenToday";

export function useRouteNoticeBanner(): RouteNotice | null {
  const location = useLocation();
  const navigate = useNavigate();
  const [routeNotice] = useState<RouteNotice | null>(() =>
    readRouteNotice(location.state),
  );

  useEffect(() => {
    if (!readRouteNotice(location.state)) return;
    void navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: null,
    });
  }, [location.pathname, location.search, location.state, navigate]);

  return routeNotice;
}

export function useTodayCheckIn() {
  const [checkInTarget, setCheckInTarget] = useState<{
    id: string;
    dishName: string;
  } | null>(null);
  const [checkInNotice, setCheckInNotice] = useState<{
    id: number;
    notice: RouteNotice;
  } | null>(null);
  return {
    checkInTarget,
    checkInNotice,
    onOpenCheckIn: (id: string, dishName: string) =>
      setCheckInTarget({ id, dishName }),
    onCloseCheckIn: () => setCheckInTarget(null),
    onCompleteCheckIn: (notice: RouteNotice) =>
      setCheckInNotice((prev) => ({ id: (prev?.id ?? 0) + 1, notice })),
  };
}

export function getTodayNotices(
  today: ReturnType<typeof useKitchenToday>,
  checkInNotice: ReturnType<typeof useTodayCheckIn>["checkInNotice"],
  routeNotice: RouteNotice | null,
) {
  const activeStatus = today.status ?? today.queueStatus;
  const statusText =
    activeStatus?.text ??
    (checkInNotice?.notice.tone === "success"
      ? checkInNotice.notice.text
      : null) ??
    (routeNotice?.tone === "success" ? routeNotice.text : null);
  const topErrorText =
    today.topError ??
    today.queueActionError ??
    (checkInNotice?.notice.tone === "error"
      ? checkInNotice.notice.text
      : null) ??
    (routeNotice?.tone === "error" ? routeNotice.text : null);

  return { activeStatus, statusText, topErrorText };
}
