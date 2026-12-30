import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  createMemoryRouter,
  Link,
  Outlet,
  RouterProvider,
  useOutletContext,
} from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { RouteErrorBoundary } from "./pages/RouteErrorBoundary";
import { appRoutes } from "./router";

vi.mock("./AppShell", () => ({
  AppShell: () => (
    <>
      <h1>Khung bếp</h1>
      <nav>
        <Link to="/pantry">Tủ lạnh</Link>
      </nav>
      <main id="main-content">
        <Outlet context="context-bếp" />
      </main>
    </>
  ),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function spyReload() {
  const reload = vi.fn();
  const realWindow = window;
  vi.stubGlobal(
    "window",
    new Proxy(realWindow, {
      get(target, prop) {
        return prop === "location"
          ? { reload }
          : Reflect.get(target, prop, target);
      },
    }),
  );
  return reload;
}

it("offline: thông báo rõ, không reload khi bấm, online tự reload đúng một lần", () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const reload = spyReload();
  render(<RouteErrorBoundary />);
  expect(
    screen.getByRole("heading", { name: "Bạn đang mất kết nối" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      "Màn hình này chưa tải được. Khi có mạng lại, màn hình sẽ tự mở.",
    ),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(reload).not.toHaveBeenCalled();
  fireEvent(window, new Event("online"));
  fireEvent(window, new Event("online"));
  expect(reload).toHaveBeenCalledTimes(1);
});

it("lỗi bắt lúc online chỉ reload khi bấm, không tự reload khi có online", () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  const reload = spyReload();
  render(<RouteErrorBoundary />);
  fireEvent(window, new Event("online"));
  expect(reload).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(reload).toHaveBeenCalledTimes(1);
});

function LoadedPage() {
  const context = useOutletContext<string>();
  return <p>{context}</p>;
}

it("lỗi lazy nằm trong shell, chỉ một main/h1; điều hướng thoát lỗi và giữ Outlet context", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const root = appRoutes[0];
  if (!root || root.index) throw new Error("Thiếu root layout");
  const children = [
    {
      path: "today",
      lazy: async () => {
        throw new Error("chunk unavailable");
      },
    },
    { path: "pantry", element: <LoadedPage /> },
  ];
  const layout = root.children?.find((route) => !route.path && !route.index);
  const router = createMemoryRouter(
    [
      {
        ...root,
        children:
          layout && !layout.index ? [{ ...layout, children }] : children,
      },
    ],
    { initialEntries: ["/today"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByText(
    "Không thể hiển thị màn hình này. Bạn vui lòng thử lại sau nhé.",
  );
  expect(screen.getByRole("navigation")).toBeInTheDocument();
  expect(screen.getAllByRole("main")).toHaveLength(1);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  await act(() => router.navigate("/pantry"));
  expect(screen.getByText("context-bếp")).toBeInTheDocument();
  expect(screen.queryByText("Đã xảy ra lỗi")).not.toBeInTheDocument();
  router.dispose();
});
