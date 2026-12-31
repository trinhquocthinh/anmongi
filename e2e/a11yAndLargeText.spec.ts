import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  assertAxeClean,
  assertContentRules,
  assertLargeTextTypography,
  assertNoHorizontalOverflow,
  assertPrimaryTouchTargets,
  waitForFiniteAnimations,
} from "./auditHelpers";
import { measurePlaceholderContrast } from "./colorContrast";
import { installStrictApiRoutes } from "./mockApiRouter";
import { SCREEN_SCENARIOS, type ScreenScenario } from "./screenScenarios";

interface ViewportCase {
  width: number;
  height: number;
}

const VIEWPORTS: readonly ViewportCase[] = [
  { width: 360, height: 800 },
  { width: 600, height: 960 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
];

const TEXT_MODES = [
  { label: "thường", isLargeText: false },
  { label: "Chữ lớn", isLargeText: true },
] as const;

async function createMatrixPage(
  browser: Browser,
  viewport: ViewportCase,
  isLargeText: boolean,
  hasKitchenProfile: boolean,
) {
  const context = await browser.newContext({ viewport });
  if (isLargeText) {
    await context.addInitScript(() => {
      window.localStorage.setItem("anmongi.largeText", "1");
    });
  }
  const page = await context.newPage();
  const guard = await installStrictApiRoutes(page, { hasKitchenProfile });
  return { context, page, guard };
}

async function auditSingleScreen(
  page: Page,
  scenario: ScreenScenario,
  viewport: ViewportCase,
  isLargeText: boolean,
  contextLabel: string,
): Promise<number> {
  await scenario.open(page);
  await waitForFiniteAnimations(page);

  if (isLargeText) {
    await expect(
      page.locator('html[data-text-size="large"]'),
      `[${contextLabel}] Thiếu html[data-text-size="large"]`,
    ).toHaveCount(1);
    await assertLargeTextTypography(page, contextLabel);
  }

  await assertAxeClean(page, contextLabel);
  await assertNoHorizontalOverflow(page, contextLabel);
  const buttonCount = await assertPrimaryTouchTargets(
    page,
    viewport.width,
    isLargeText,
    contextLabel,
  );
  await assertContentRules(page, {
    requireAllergyDisclaimer: scenario.requireAllergyDisclaimer,
    contextLabel,
  });

  const placeholderResult = await measurePlaceholderContrast(page);
  expect
    .soft(
      placeholderResult.violations,
      `[${contextLabel}] Tương phản ::placeholder < 4.5:1`,
    )
    .toEqual([]);
  return buttonCount;
}

test.describe("TC-140.core SPEC-052: Kiểm tra a11y, Chữ lớn và nội dung", () => {
  for (const viewport of VIEWPORTS) {
    for (const mode of TEXT_MODES) {
      test(`TC-140.core SPEC-052: ${viewport.width}x${viewport.height} (${mode.label})`, async ({
        browser,
      }) => {
        let checkedButtons = 0;
        for (const scenario of SCREEN_SCENARIOS) {
          const label = `${scenario.name} @ ${viewport.width}x${viewport.height} (${mode.label})`;
          const { context, page, guard } = await createMatrixPage(
            browser,
            viewport,
            mode.isLargeText,
            scenario.hasKitchenProfile,
          );
          try {
            checkedButtons += await auditSingleScreen(
              page,
              scenario,
              viewport,
              mode.isLargeText,
              label,
            );
            guard.assertClean(label);
          } finally {
            await context.close();
          }
        }
        // Chặn phép đo nút xanh giả khi class nút chính bị đổi tên
        expect(checkedButtons).toBeGreaterThan(0);
      });
    }
  }
});
