import type { Page } from "@playwright/test";

export interface PlaceholderContrastViolation {
  selector: string;
  placeholder: string;
  ratio: number;
  foreground: string;
  background: string;
}

export interface PlaceholderContrastResult {
  checkedCount: number;
  violations: PlaceholderContrastViolation[];
}

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

interface RawPlaceholderSample {
  selector: string;
  placeholder: string;
  fgColor: string;
  fgOpacity: string;
  bgColors: string[];
}

function parseColor(raw: string): Rgba | null {
  const m = raw.match(
    /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i,
  );
  if (!m) return null;
  return {
    r: Number(m[1]),
    g: Number(m[2]),
    b: Number(m[3]),
    a: m[4] === undefined ? 1 : Number(m[4]),
  };
}

function composite(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a + bg.a * (1 - fg.a);
  if (a === 0) return { r: 255, g: 255, b: 255, a: 1 };
  return {
    r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
    g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
    b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
    a,
  };
}

function luminance(c: Rgba): number {
  const toLinear = (v: number): number => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return (
    0.2126 * toLinear(c.r) + 0.7152 * toLinear(c.g) + 0.0722 * toLinear(c.b)
  );
}

function resolveBg(bgColors: string[]): Rgba {
  let bg: Rgba = { r: 255, g: 255, b: 255, a: 1 };
  for (let i = bgColors.length - 1; i >= 0; i -= 1) {
    const raw = bgColors[i];
    const parsed = raw ? parseColor(raw) : null;
    if (parsed && parsed.a > 0) {
      bg = composite(parsed, bg);
    }
  }
  return bg;
}

function evaluateSample(
  sample: RawPlaceholderSample,
): PlaceholderContrastViolation | null {
  const fgParsed = parseColor(sample.fgColor) ?? {
    r: 118,
    g: 118,
    b: 118,
    a: 1,
  };
  const opacity = Number.parseFloat(sample.fgOpacity || "1");
  const effectiveFg: Rgba = {
    ...fgParsed,
    a: fgParsed.a * (Number.isNaN(opacity) ? 1 : opacity),
  };
  const bg = resolveBg(sample.bgColors);
  const blended = composite(effectiveFg, bg);
  const l1 = Math.max(luminance(blended), luminance(bg));
  const l2 = Math.min(luminance(blended), luminance(bg));
  const ratio = Number(((l1 + 0.05) / (l2 + 0.05)).toFixed(2));
  if (ratio >= 4.5) return null;
  return {
    selector: sample.selector,
    placeholder: sample.placeholder,
    ratio,
    foreground: `${sample.fgColor} (opacity ${sample.fgOpacity})`,
    background: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
  };
}

// Đo tương phản ::placeholder (tính cả opacity) trên nền thật của mọi ô có placeholder
export async function measurePlaceholderContrast(
  page: Page,
): Promise<PlaceholderContrastResult> {
  const samples = await page.evaluate((): RawPlaceholderSample[] => {
    const inputs = Array.from(
      document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        "input[placeholder], textarea[placeholder]",
      ),
    );
    const out: RawPlaceholderSample[] = [];
    for (const el of inputs) {
      const placeholder = el.getAttribute("placeholder")?.trim() ?? "";
      if (!placeholder) continue;
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (
        rect.width <= 1 ||
        rect.height <= 1 ||
        style.display === "none" ||
        style.visibility === "hidden"
      ) {
        continue;
      }
      const bgColors: string[] = [];
      let cur: Element | null = el;
      while (cur) {
        bgColors.push(getComputedStyle(cur).backgroundColor);
        cur = cur.parentElement;
      }
      const phStyle = getComputedStyle(el, "::placeholder");
      out.push({
        selector: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}`,
        placeholder,
        fgColor: phStyle.color,
        fgOpacity: phStyle.opacity,
        bgColors,
      });
    }
    return out;
  });

  const violations = samples
    .map(evaluateSample)
    .filter((v): v is PlaceholderContrastViolation => v !== null);
  return { checkedCount: samples.length, violations };
}
