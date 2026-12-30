import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string) {
  return readFileSync(`${process.cwd()}/${path}`, "utf8");
}

describe("Kiểu chữ Hôm nay", () => {
  it("dùng token cho mọi cỡ chữ và chiều cao dòng", () => {
    const today = read(
      "src/features/kitchen-today/presentation/components/kitchenToday.module.css",
    );
    const shell = read("src/app/AppShell.module.css");
    const blocks = shell.match(/\.today[^{}]*\{[^{}]*\}/g) ?? [];
    expect(blocks.length).toBeGreaterThan(0);
    for (const css of [today, ...blocks]) {
      expect(css).not.toMatch(/font-size:\s*\d+(?:\.\d+)?px/);
      expect(css).not.toMatch(/line-height:\s*\d+(?:\.\d+)?px/);
    }
    expect(read("index.html")).toContain('class="kitchenScope"');
  });
});
