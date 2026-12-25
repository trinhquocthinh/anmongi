import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const rootDir = process.cwd();
const tokensPath = path.join(rootDir, "src/shared/styles/tokens.css");
const globalPath = path.join(rootDir, "src/shared/styles/global.css");

describe("Design tokens và global CSS", () => {
  it("khai báo đủ các token khóa trong .kitchenScope và chế độ Chữ lớn", () => {
    const tokensCss = readFileSync(tokensPath, "utf8");

    expect(tokensCss).toContain(".kitchenScope");
    expect(tokensCss).toContain('[data-text-size="large"] .kitchenScope');
    expect(tokensCss).toMatch(/--kitchen-color-placeholder:\s*#55615f/i);
    expect(tokensCss).toContain("--kitchen-font-body-size: 19px");
    expect(tokensCss).toContain("--kitchen-touch-min: 52px");
    expect(tokensCss).toMatch(/0 0 0 2px #ffffff,\s*0 0 0 4px #b84a27/i);
    expect(tokensCss).toContain("prefers-reduced-motion: reduce");
  });

  it("khai báo bố cục tablet 560px, lưới desktop 340px và font Be Vietnam Pro trong global.css", () => {
    const globalCss = readFileSync(globalPath, "utf8");

    expect(globalCss).toContain('"Be Vietnam Pro", system-ui, sans-serif');
    const shellCss = readFileSync(
      path.join(rootDir, "src/app/AppShell.module.css"),
      "utf8",
    );
    expect(shellCss).toContain("min(560px, calc(100% - 48px))");
    expect(globalCss).toContain("minmax(0, 1fr) 340px");
    expect(globalCss).toContain(":focus-visible");
  });

  it("các tệp font @fontsource/be-vietnam-pro đều có font-display: swap", () => {
    const fontFiles = [
      "vietnamese-400.css",
      "vietnamese-500.css",
      "vietnamese-600.css",
      "vietnamese-700.css",
      "latin-400.css",
      "latin-500.css",
      "latin-600.css",
      "latin-700.css",
    ];

    for (const fileName of fontFiles) {
      const css = readFileSync(
        path.join(rootDir, "node_modules/@fontsource/be-vietnam-pro", fileName),
        "utf8",
      );
      expect(css).toContain("font-display: swap");
    }
  });
});
