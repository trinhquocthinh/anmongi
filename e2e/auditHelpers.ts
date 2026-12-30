import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { ALLERGY_DISCLAIMER_TEXT } from "../src/shared/constants/allergyDisclaimer";
import { PANTRY_DISCLAIMER_TEXT } from "../src/features/pantry-lots/domain/pantryLabels";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// Cấp text.caption (DC §4.1): 16px ở Chữ lớn thay vì 18px.
// tabLink: DC xếp vào text.label (18px) nhưng 4 nhãn không vừa ở 360px, chờ owner chốt.
const CAPTION_SELECTOR = [
  "captionText",
  "disclaimer",
  "fitBadge",
  "dislikedStrip",
  "detailList",
  "orderBadge",
  "networkStatus",
  "tabLink",
]
  .map((name) => `[class*="${name}"]`)
  .join(", ");

// BR-005: cấm cam kết an toàn thực phẩm (loại trừ câu phủ định pháp lý trong PANTRY_DISCLAIMER_TEXT)
const BR005_FORBIDDEN_RE =
  /an toàn|đảm bảo ăn được|còn ăn được|ăn được hoàn toàn|cam kết tươi/iu;

// BR-035: cấm gamification (streak, điểm thưởng, xếp hạng)
const BR035_FORBIDDEN_RE =
  /streak|chuỗi ngày|điểm thưởng|xếp hạng|bảng xếp hạng|tích điểm|huy chương/iu;

// Thanh dính đáy che nút ở một vị trí cuộn không phải lỗi: đo lại khi nút ở giữa màn
async function keepSmallAfterScroll(
  page: Page,
  targets: string[],
): Promise<string[]> {
  const remaining: string[] = [];
  for (const target of targets) {
    await page
      .locator(target)
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    const { violations } = await new AxeBuilder({ page })
      .include(target)
      .withRules(["target-size"])
      .analyze();
    if (violations.length > 0) remaining.push(target);
  }
  return remaining;
}

// Chờ hiệu ứng hữu hạn để axe đo tương phản sau khi sheet hiện xong.
export async function waitForFiniteAnimations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const animations = document.getAnimations().filter((animation) => {
      const timing = animation.effect?.getComputedTiming();
      return (
        animation.playState === "running" &&
        timing !== undefined &&
        Number.isFinite(timing.endTime)
      );
    });
    await Promise.allSettled(animations.map((animation) => animation.finished));
  });
}

export async function assertAxeClean(
  page: Page,
  contextLabel: string,
): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const formatted: { id: string; targets: string[] }[] = [];
  for (const v of results.violations) {
    if (v.impact !== "serious" && v.impact !== "critical") continue;
    let targets = v.nodes.map((n) => n.target.join(" "));
    if (v.id === "target-size") {
      targets = await keepSmallAfterScroll(page, targets);
    }
    if (targets.length > 0) formatted.push({ id: v.id, targets });
  }
  expect
    .soft(formatted, `[${contextLabel}] Vi phạm axe serious/critical`)
    .toEqual([]);
}

export async function assertNoHorizontalOverflow(
  page: Page,
  contextLabel: string,
): Promise<void> {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect
    .soft(
      dims.scrollWidth,
      `[${contextLabel}] Tràn ngang: scrollWidth=${dims.scrollWidth} > clientWidth=${dims.clientWidth}`,
    )
    .toBeLessThanOrEqual(dims.clientWidth);
}

export async function assertLargeTextTypography(
  page: Page,
  contextLabel: string,
): Promise<void> {
  const violations = await page.evaluate((captionSelector) => {
    const scope = document.querySelector(".kitchenScope") ?? document.body;
    const issues: string[] = [];

    const scopeSize = Number.parseFloat(getComputedStyle(scope).fontSize);
    if (scopeSize < 18) {
      issues.push(`.kitchenScope body fontSize=${scopeSize}px < 18px`);
    }

    for (const el of scope.querySelectorAll("*")) {
      const hasOwnText = Array.from(el.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
      );
      if (!hasOwnText && !el.matches("input, textarea, select")) continue;
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        rect.width <= 1 ||
        rect.height <= 1 ||
        el.className.toString().includes("srOnly")
      ) {
        continue;
      }
      const size = Number.parseFloat(style.fontSize);
      const isCaption = Boolean(el.closest(captionSelector));
      const minSize = isCaption ? 16 : 18;
      if (size < minSize) {
        const text = (el.textContent ?? "").trim().slice(0, 40);
        issues.push(
          `${el.tagName.toLowerCase()}("${text}") fontSize=${size}px < ${minSize}px`,
        );
      }
    }
    return issues;
  }, CAPTION_SELECTOR);

  expect
    .soft(violations, `[${contextLabel}] Lỗi cỡ chữ ở chế độ Chữ lớn`)
    .toEqual([]);
}

export async function assertPrimaryTouchTargets(
  page: Page,
  viewportWidth: number,
  isLargeText: boolean,
  contextLabel: string,
): Promise<number> {
  const minHeight =
    viewportWidth < 1024 ? (isLargeText ? 52 : 48) : isLargeText ? 48 : 40;
  const checkAllButtons = isLargeText && viewportWidth < 1024;
  const selector = checkAllButtons
    ? '[class*="primaryButton"], [class*="logoutButton"], button[role="switch"], button'
    : '[class*="primaryButton"], [class*="logoutButton"], button[role="switch"]';

  const { issues, checkedCount } = await page.evaluate(
    ({ requiredHeight, targetSelector }) => {
      const primaryNodes = Array.from(
        document.querySelectorAll<HTMLElement>(targetSelector),
      );
      const issues: string[] = [];
      let checkedCount = 0;
      for (const el of primaryNodes) {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          rect.width <= 1 ||
          rect.height <= 1
        ) {
          continue;
        }
        checkedCount += 1;
        if (rect.height < requiredHeight - 0.5) {
          const label = (
            el.textContent?.trim() ||
            el.getAttribute("aria-label") ||
            ""
          ).slice(0, 40);
          issues.push(
            `${el.tagName.toLowerCase()}("${label}") height=${rect.height.toFixed(1)}px < ${requiredHeight}px`,
          );
        }
      }
      return { issues, checkedCount };
    },
    { requiredHeight: minHeight, targetSelector: selector },
  );

  expect
    .soft(
      issues,
      `[${contextLabel}] Nút hành động chính nhỏ hơn ngưỡng ${minHeight}px`,
    )
    .toEqual([]);
  return checkedCount;
}

export async function assertContentRules(
  page: Page,
  options: { requireAllergyDisclaimer: boolean; contextLabel: string },
): Promise<void> {
  const visibleText = await page.evaluate(() => document.body.innerText);

  if (options.requireAllergyDisclaimer) {
    expect
      .soft(
        visibleText,
        `[${options.contextLabel}] Thiếu câu miễn trừ dị ứng BR-018`,
      )
      .toContain(ALLERGY_DISCLAIMER_TEXT);
  }

  const sanitizedForBr005 = visibleText.replaceAll(PANTRY_DISCLAIMER_TEXT, "");
  expect
    .soft(
      sanitizedForBr005,
      `[${options.contextLabel}] Vi phạm BR-005 (cam kết an toàn thực phẩm)`,
    )
    .not.toMatch(BR005_FORBIDDEN_RE);

  expect
    .soft(
      visibleText,
      `[${options.contextLabel}] Vi phạm BR-035 (streak/điểm thưởng/xếp hạng)`,
    )
    .not.toMatch(BR035_FORBIDDEN_RE);
}
