// @vitest-environment node
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const SCRIPT_PATH = fileURLToPath(
  new URL("./perf-budget.mjs", import.meta.url),
);

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "anmongi-perf-budget-"));
  tempDirs.push(dir);
  return dir;
}

function createAssetsDir(rootDir: string): string {
  const assetsDir = path.join(rootDir, "dist", "assets");
  mkdirSync(assetsDir, { recursive: true });
  return assetsDir;
}

function runPerfBudget(cwd: string) {
  return spawnSync(process.execPath, [SCRIPT_PATH], {
    cwd,
    encoding: "utf8",
  });
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("TC-140 SPEC-052: Kiểm tra ngân sách hiệu năng gzip JS", () => {
  it("TC-140 SPEC-052: thoát 0 khi tổng gzip JS dưới trần 200 KB", () => {
    const dir = createTempDir();
    const assetsDir = createAssetsDir(dir);
    writeFileSync(
      path.join(assetsDir, "index.js"),
      "export const hello = 'anmongi';\n".repeat(100),
    );

    const result = runPerfBudget(dir);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("giới hạn 200.00 KB");
  });

  it("TC-140 SPEC-052: thoát khác 0 và báo vượt trần khi gzip JS trên 200 KB", () => {
    const dir = createTempDir();
    const assetsDir = createAssetsDir(dir);
    // Byte ngẫu nhiên để gzip không nén xuống dưới 200 KB
    writeFileSync(path.join(assetsDir, "bundle.js"), randomBytes(210 * 1024));

    const result = runPerfBudget(dir);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Vượt ngân sách hiệu năng");
  });

  it("TC-140 SPEC-052: thoát khác 0 khi thiếu thư mục dist/assets", () => {
    const dir = createTempDir();

    const result = runPerfBudget(dir);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Không tìm thấy thư mục dist/assets");
  });

  it("TC-140 SPEC-052: bỏ qua tệp AppleDouble ._* khi tính dung lượng", () => {
    const dir = createTempDir();
    const assetsDir = createAssetsDir(dir);
    writeFileSync(path.join(assetsDir, "app.js"), "console.log('ok');");
    writeFileSync(path.join(assetsDir, "._app.js"), randomBytes(220 * 1024));

    const withValidJs = runPerfBudget(dir);
    expect(withValidJs.status).toBe(0);
    expect(withValidJs.stdout).toContain("(1 tệp)");

    const onlyHiddenDir = createTempDir();
    const onlyHiddenAssets = createAssetsDir(onlyHiddenDir);
    writeFileSync(
      path.join(onlyHiddenAssets, "._only.js"),
      "console.log('ignored');",
    );

    const withoutValidJs = runPerfBudget(onlyHiddenDir);
    expect(withoutValidJs.status).not.toBe(0);
    expect(withoutValidJs.stderr).toContain(
      "Không tìm thấy tệp JavaScript nào",
    );
  });
});
