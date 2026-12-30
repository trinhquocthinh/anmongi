import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const MAX_GZIP_BYTES = 200 * 1024;
const distDir = path.resolve(process.cwd(), "dist");
const manifestPath = path.join(distDir, ".vite/manifest.json");
const kb = (bytes) => (bytes / 1024).toFixed(2);

function readManifest() {
  if (!existsSync(manifestPath)) {
    throw new Error(
      "Không tìm thấy dist/.vite/manifest.json. Hãy chạy build trước.",
    );
  }
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch {
    throw new Error("Không đọc được manifest JSON hợp lệ.");
  }
  for (const [key, chunk] of Object.entries(manifest)) {
    for (const imported of [
      ...(chunk.imports ?? []),
      ...(chunk.dynamicImports ?? []),
    ]) {
      if (!Object.hasOwn(manifest, imported)) {
        throw new Error(
          `Khóa import "${imported}" không có trong manifest (từ "${key}").`,
        );
      }
    }
    if (!existsSync(path.join(distDir, chunk.file))) {
      throw new Error(`Tệp trong manifest không tồn tại: ${chunk.file}`);
    }
  }
  return manifest;
}

function closure(manifest, roots, includeDynamic = false) {
  const visited = new Set();
  const pending = [...roots];
  while (pending.length > 0) {
    const key = pending.pop();
    if (visited.has(key)) continue;
    visited.add(key);
    const chunk = manifest[key];
    pending.push(...(chunk.imports ?? []));
    if (includeDynamic) pending.push(...(chunk.dynamicImports ?? []));
  }
  return visited;
}

function jsFiles(manifest, keys) {
  return new Set(
    [...keys]
      .map((key) => manifest[key].file)
      .filter((file) => file.endsWith(".js")),
  );
}

function measure(manifest, entries) {
  const sizes = new Map();
  const sum = (files) => {
    let bytes = 0;
    for (const file of files) {
      if (!sizes.has(file)) {
        sizes.set(
          file,
          gzipSync(readFileSync(path.join(distDir, file))).length,
        );
      }
      bytes += sizes.get(file);
    }
    return bytes;
  };
  const initial = jsFiles(manifest, closure(manifest, entries));
  const routes = new Set();
  for (const key of closure(manifest, entries, true)) {
    for (const route of manifest[key].dynamicImports ?? []) routes.add(route);
  }
  let heaviestRoute = "không có";
  let extraBytes = 0;
  for (const route of routes) {
    const files = jsFiles(manifest, closure(manifest, [route]));
    const bytes = sum([...files].filter((file) => !initial.has(file)));
    if (heaviestRoute === "không có" || bytes > extraBytes) {
      heaviestRoute = route;
      extraBytes = bytes;
    }
  }
  const all = jsFiles(manifest, Object.keys(manifest));
  return {
    initialBytes: sum(initial),
    heaviestRoute,
    extraBytes,
    allBytes: sum(all),
    count: all.size,
  };
}

function main() {
  const manifest = readManifest();
  const entries = Object.keys(manifest).filter((key) => manifest[key].isEntry);
  if (entries.length === 0) throw new Error("Manifest không có entry.");
  const { initialBytes, heaviestRoute, extraBytes, allBytes, count } = measure(
    manifest,
    entries,
  );
  const totalBytes = initialBytes + extraBytes;
  console.log(`Khởi tạo: ${kb(initialBytes)} KB (${initialBytes} byte)`);
  console.log(
    `Route nặng nhất: ${heaviestRoute}; phần thêm: ${kb(extraBytes)} KB (${extraBytes} byte)`,
  );
  console.log(
    `Tổng: ${kb(totalBytes)} KB (${totalBytes} byte) / giới hạn 200.00 KB`,
  );
  console.log(
    `Tham khảo tổng mọi màn (${count} tệp JS): ${kb(allBytes)} KB (không dùng để chặn)`,
  );
  if (totalBytes > MAX_GZIP_BYTES) {
    throw new Error(
      `Vượt ngân sách hiệu năng: ${kb(totalBytes)} KB > 200.00 KB (${MAX_GZIP_BYTES} byte).`,
    );
  }
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
