// @vitest-environment node
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";

const SCRIPT_PATH = fileURLToPath(
  new URL("./perf-budget.mjs", import.meta.url),
);
const tempDirs: string[] = [];
type Chunk = {
  file: string;
  isEntry?: boolean;
  imports?: string[];
  dynamicImports?: string[];
};

function createTempDir() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "anmongi-perf-budget-"));
  tempDirs.push(dir);
  return dir;
}

function writeFixture(
  manifest: Record<string, Chunk>,
  sizes: Record<string, number | Buffer> = {},
) {
  const dir = createTempDir();
  mkdirSync(path.join(dir, "dist/.vite"), { recursive: true });
  writeFileSync(
    path.join(dir, "dist/.vite/manifest.json"),
    JSON.stringify(manifest),
  );
  for (const file of new Set(
    Object.values(manifest).map((chunk) => chunk.file),
  )) {
    const target = path.join(dir, "dist", file);
    mkdirSync(path.dirname(target), { recursive: true });
    const size = sizes[file] ?? 1024;
    writeFileSync(target, typeof size === "number" ? randomBytes(size) : size);
  }
  return dir;
}

function runPerfBudget(cwd: string) {
  return spawnSync(process.execPath, [SCRIPT_PATH], { cwd, encoding: "utf8" });
}

const entry = (extra: Partial<Chunk> = {}): Chunk => ({
  file: "assets/app.js",
  isEntry: true,
  ...extra,
});
const route = (extra: Partial<Chunk> = {}): Chunk => ({
  file: "assets/route.js",
  ...extra,
});

afterEach(() => {
  for (const dir of tempDirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

describe("TC-140 SPEC-052: Khởi tạo và route lazy nặng nhất", () => {
  it("TC-140 SPEC-052: dưới trần đạt và không tính tệp ngoài manifest", () => {
    const dir = writeFixture({ app: entry() });
    writeFileSync(
      path.join(dir, "dist/assets/._app.js"),
      randomBytes(220 * 1024),
    );
    const result = runPerfBudget(dir);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Khởi tạo:");
    expect(result.stdout).toContain("không có");
    expect(result.stdout).toContain("phần thêm: 0.00 KB");
    expect(result.stdout).toContain("giới hạn 200.00 KB");
    expect(result.stdout).toContain("Tham khảo tổng mọi màn (1 tệp JS):");
  });

  it("TC-140 SPEC-052: khởi tạo vượt trần thì đỏ", () => {
    const dir = writeFixture({ app: entry() }, { "assets/app.js": 210 * 1024 });
    const result = runPerfBudget(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Vượt ngân sách hiệu năng");
  });

  it("TC-140 SPEC-052: cộng bao đóng tĩnh của route vượt trần và nêu tên", () => {
    const dir = writeFixture(
      {
        app: entry({ dynamicImports: ["heavy-route"] }),
        "heavy-route": route({ imports: ["dependency"] }),
        dependency: { file: "assets/dependency.js" },
      },
      { "assets/app.js": 100 * 1024, "assets/dependency.js": 110 * 1024 },
    );
    const result = runPerfBudget(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Vượt ngân sách hiệu năng");
    expect(result.stdout).toContain("Route nặng nhất: heavy-route");
  });

  it("TC-140 SPEC-052: tổng nhiều route vượt trần nhưng từng route vừa thì đạt", () => {
    const dir = writeFixture(
      {
        app: entry({ dynamicImports: ["one", "two"] }),
        one: route(),
        two: route({ file: "assets/two.js" }),
      },
      {
        "assets/app.js": 80 * 1024,
        "assets/route.js": 100 * 1024,
        "assets/two.js": 100 * 1024,
      },
    );
    const result = runPerfBudget(dir);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Tham khảo tổng mọi màn (3 tệp JS): 280.");
  });

  it("TC-140 SPEC-052: dùng chung với khởi tạo và nhiều entry chỉ tính một lần", () => {
    const dir = writeFixture(
      {
        app: entry({ imports: ["shared"], dynamicImports: ["lazy"] }),
        second: entry({ file: "assets/second.js", imports: ["shared"] }),
        lazy: route({ imports: ["shared", "alias"] }),
        shared: { file: "assets/shared.js" },
        alias: { file: "assets/shared.js" },
      },
      { "assets/shared.js": 120 * 1024, "assets/route.js": 50 * 1024 },
    );
    expect(runPerfBudget(dir).status).toBe(0);
  });

  it("TC-140 SPEC-052: import vòng không treo và vẫn tính đủ bao đóng", () => {
    const dir = writeFixture(
      {
        app: entry({ imports: ["cycle"] }),
        cycle: { file: "assets/cycle.js", imports: ["app"] },
      },
      { "assets/cycle.js": 210 * 1024 },
    );
    const result = runPerfBudget(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Vượt ngân sách hiệu năng");
  });

  it("TC-140 SPEC-052: dynamic import lồng trong route lazy vẫn bị tính", () => {
    const dir = writeFixture(
      {
        app: entry({ dynamicImports: ["lazy"] }),
        lazy: route({ imports: ["helper"] }),
        helper: { file: "assets/helper.js", dynamicImports: ["nested"] },
        nested: { file: "assets/nested.js", dynamicImports: ["lazy"] },
      },
      { "assets/nested.js": 210 * 1024 },
    );
    const result = runPerfBudget(dir);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("Route nặng nhất: nested");
  });
});

describe("TC-140 SPEC-052: Biên và lỗi manifest", () => {
  it("TC-140 SPEC-052: đúng 200 * 1024 byte gzip vẫn đạt", () => {
    const limit = 200 * 1024;
    const bytes = randomBytes(limit);
    let length = limit;
    while (gzipSync(bytes.subarray(0, length)).length !== limit) {
      length += limit - gzipSync(bytes.subarray(0, length)).length;
    }
    const dir = writeFixture(
      { app: entry() },
      { "assets/app.js": bytes.subarray(0, length) },
    );
    const result = runPerfBudget(dir);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("200.00 KB (204800 byte)");
  });

  it("TC-140 SPEC-052: chỉ tính JS và bỏ qua chunk không đi tới được khi chặn", () => {
    const dir = writeFixture(
      {
        app: entry({ imports: ["style"] }),
        style: { file: "assets/style.css" },
        orphan: route(),
      },
      { "assets/style.css": 220 * 1024, "assets/route.js": 220 * 1024 },
    );
    const result = runPerfBudget(dir);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Tham khảo tổng mọi màn (2 tệp JS): 221.");
  });

  it("TC-140 SPEC-052: thiếu manifest thì báo đỏ", () => {
    const result = runPerfBudget(createTempDir());
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "Không tìm thấy dist/.vite/manifest.json. Hãy chạy build trước.",
    );
  });

  it("TC-140 SPEC-052: manifest không có entry thì báo đỏ", () => {
    const result = runPerfBudget(writeFixture({ lazy: route() }));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Manifest không có entry.");
  });

  it.each(["imports", "dynamicImports"] as const)(
    "TC-140 SPEC-052: khóa %s không có trong manifest thì báo đỏ",
    (field) => {
      const result = runPerfBudget(
        writeFixture({ app: entry({ [field]: ["missing"] }) }),
      );
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'Khóa import "missing" không có trong manifest',
      );
    },
  );

  it.each(["assets/app.js", "assets/style.css"])(
    "TC-140 SPEC-052: tệp %s trong manifest không tồn tại thì báo đỏ",
    (file) => {
      const dir = writeFixture({
        app: entry(),
        style: { file: "assets/style.css" },
      });
      rmSync(path.join(dir, "dist", file));
      const result = runPerfBudget(dir);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        `Tệp trong manifest không tồn tại: ${file}`,
      );
    },
  );
});
