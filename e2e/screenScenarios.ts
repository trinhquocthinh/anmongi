import { expect, type Page } from "@playwright/test";

export interface ScreenScenario {
  name: string;
  hasKitchenProfile: boolean;
  requireAllergyDisclaimer: boolean;
  open: (page: Page) => Promise<void>;
}

async function waitForOnboardingLoaded(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByText("Mẹ", { exact: true })).toBeVisible();
  await expect(page.getByText("Cá kho tộ")).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: path === "/onboarding" ? "Lưu & Xem gợi ý món" : "Lưu thay đổi",
    }),
  ).toBeVisible();
}

const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 1024) >= 1024;

const visibleText = (page: Page, text: string) =>
  page.getByText(text).filter({ visible: true }).first();

async function openPlannedDishes(page: Page) {
  await page.goto("/planned-dishes");
  await expect(visibleText(page, "Cá kho tộ")).toBeVisible();
  await expect(visibleText(page, "Thịt kho trứng")).toBeVisible();
  // Dưới 1024 px, hàng đợi nằm trong khay đang đóng nên món thứ hai phải ẩn.
  const secondDish = page.getByText("Canh chua cá lóc").first();
  if (isDesktop(page)) await expect(secondDish).toBeVisible();
  else await expect(secondDish).toBeHidden();
}

async function openPantry(page: Page) {
  await page.goto("/pantry");
  if (!isDesktop(page)) {
    const trayToggle = page.getByRole("button", {
      name: /Cần dùng sớm/,
      expanded: false,
    });
    await trayToggle.click();
    await expect(
      page.getByRole("button", { name: /Cần dùng sớm/, expanded: true }),
    ).toHaveAttribute("aria-expanded", "true");
  }
  await expect(visibleText(page, "Thịt ba chỉ")).toBeVisible();
  await expect(visibleText(page, "Cá lóc")).toBeVisible();
}

async function openQueue(page: Page) {
  await openPlannedDishes(page);
  if (!isDesktop(page)) {
    await page
      .getByRole("button", { name: /Món sắp nấu · Bấm để quản lý/ })
      .click();
  }
  await expect(
    page.getByRole("heading", { name: "Món sắp nấu", exact: true, level: 2 }),
  ).toBeVisible();
  await expect(visibleText(page, "Canh chua cá lóc")).toBeVisible();
}

// Mỗi màn/trạng thái đều chờ nội dung thật hiện ra.
export const SCREEN_SCENARIOS: readonly ScreenScenario[] = [
  {
    name: "/shopping-list",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: false,
    open: async (page) => {
      await page.goto("/shopping-list");
      await expect(
        page.getByRole("heading", { name: "Cần mua", exact: true }),
      ).toBeVisible();
      await expect(page.getByText("Cá lóc", { exact: true })).toBeVisible();
    },
  },
  {
    name: "/shopping-list (Cất tất cả)",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: false,
    open: async (page) => {
      await page.goto("/shopping-list");
      await page
        .getByRole("button", { name: "Cất tất cả vào Tủ lạnh (1)" })
        .click();
      await expect(
        page.getByRole("dialog", { name: "Cất vào Tủ lạnh để nhớ dùng" }),
      ).toBeVisible();
    },
  },
  {
    name: "/onboarding",
    hasKitchenProfile: false,
    requireAllergyDisclaimer: true,
    open: (page) => waitForOnboardingLoaded(page, "/onboarding"),
  },
  {
    name: "/today",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: false,
    open: async (page) => {
      await page.goto("/today");
      await expect(
        page.getByRole("button", { name: "Đã lấy ra rã đông" }),
      ).toBeVisible();
      await expect(page.getByText("Cá kho tộ").first()).toBeVisible();
      await expect(page.getByText("Thịt ba chỉ").first()).toBeVisible();
    },
  },
  {
    name: "/planned-dishes",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: true,
    open: openPlannedDishes,
  },
  {
    name: "/planned-dishes (Mở khay)",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: true,
    open: openQueue,
  },
  {
    name: "/planned-dishes (Đổi món)",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: true,
    open: async (page) => {
      await openQueue(page);
      await page.getByRole("button", { name: "Đổi món Cá kho tộ" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText("Cá chiên giòn")).toBeVisible();
    },
  },
  {
    name: "/dishes",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: false,
    open: async (page) => {
      await page.goto("/dishes");
      await expect(page.getByText("Cá kho tộ").first()).toBeVisible();
      await expect(page.getByText("Canh chua cá lóc").first()).toBeVisible();
    },
  },
  {
    name: "/pantry",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: false,
    open: openPantry,
  },
  {
    name: "/pantry (Thêm lô)",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: false,
    open: async (page) => {
      await openPantry(page);
      if (isDesktop(page)) {
        await page.getByRole("button", { name: "+ Cất đồ vào tủ" }).click();
      } else {
        // Màn nhỏ: nút + ở thanh đáy mở phần giọng nói, "Gõ tay" mới ra form.
        await page
          .getByRole("button", { name: "Cất đồ vào tủ bằng giọng nói" })
          .click();
        await page.getByRole("button", { name: "Gõ tay" }).click();
      }
      const dialog = page.getByRole("dialog", { name: "Cất đồ vào tủ" });
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole("textbox", { name: "Tên món cần cất" }),
      ).toBeVisible();
      await expect(
        dialog.getByRole("button", { name: "Cất 0 món" }),
      ).toBeVisible();
    },
  },
  {
    name: "/today (Check-in)",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: false,
    open: async (page) => {
      await page.goto("/today");
      await page.getByRole("button", { name: "Check-in đã nấu" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText("Đã nấu xong Cá kho tộ?")).toBeVisible();
      await expect(dialog.getByText("Cá lóc").first()).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Xong" })).toBeVisible();
    },
  },
  {
    name: "/settings",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: false,
    open: async (page) => {
      await page.goto("/settings");
      await expect(
        page.getByText("Hồ sơ bếp & Sở thích thành viên"),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Đăng xuất khỏi anmongi" }),
      ).toBeVisible();
    },
  },
  {
    name: "/settings/kitchen-profile",
    hasKitchenProfile: true,
    requireAllergyDisclaimer: true,
    open: (page) => waitForOnboardingLoaded(page, "/settings/kitchen-profile"),
  },
];
