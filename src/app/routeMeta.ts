import { matchPath } from "react-router";

export interface RouteMeta {
  readonly pattern: string;
  readonly title: string;
  readonly showTabBar: boolean;
  readonly showBackButton: boolean;
  readonly backLabel?: string;
  readonly backTo?: string;
}

const ROUTE_META_LIST: ReadonlyArray<RouteMeta> = [
  {
    pattern: "/today",
    title: "Hôm nay",
    showTabBar: true,
    showBackButton: false,
  },
  {
    pattern: "/planned-dishes",
    title: "Món sắp nấu",
    showTabBar: true,
    showBackButton: false,
  },
  {
    pattern: "/pantry",
    title: "Bếp nhà",
    showTabBar: true,
    showBackButton: false,
  },
  {
    pattern: "/shopping-list",
    title: "Đi chợ",
    showTabBar: true,
    showBackButton: false,
  },
  {
    pattern: "/settings",
    title: "Cài đặt",
    showTabBar: true,
    showBackButton: false,
  },
  {
    pattern: "/settings/kitchen-profile",
    title: "Hồ sơ bếp",
    showTabBar: true,
    showBackButton: true,
    backLabel: "Cài đặt",
    backTo: "/settings",
  },
  {
    pattern: "/onboarding",
    title: "Thiết lập bếp",
    showTabBar: false,
    showBackButton: false,
  },
  {
    pattern: "/dishes",
    title: "Sổ món",
    showTabBar: true,
    showBackButton: true,
    backLabel: "Món sắp nấu",
    backTo: "/planned-dishes",
  },
  {
    pattern: "/check-in/:plannedDishId",
    title: "Check-in",
    showTabBar: false,
    showBackButton: true,
  },
  {
    pattern: "/capture/review",
    title: "Cần xác nhận lại",
    showTabBar: true,
    showBackButton: true,
    backLabel: "Bếp nhà",
    backTo: "/pantry",
  },
];

const NOT_FOUND_META: RouteMeta = {
  pattern: "*",
  title: "Không tìm thấy trang",
  showTabBar: true,
  showBackButton: false,
};

export function resolveRouteMeta(pathname: string): RouteMeta {
  for (const meta of ROUTE_META_LIST) {
    if (matchPath({ path: meta.pattern, end: true }, pathname)) {
      return meta;
    }
  }
  return NOT_FOUND_META;
}
