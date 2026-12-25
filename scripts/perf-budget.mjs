import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const MAX_GZIP_BYTES = 200 * 1024;
const assetsDir = path.resolve(process.cwd(), "dist/assets");

if (!existsSync(assetsDir)) {
  console.error("Không tìm thấy thư mục dist/assets. Hãy chạy build trước.");
  process.exit(1);
}

const jsFiles = readdirSync(assetsDir).filter(
  (fileName) => fileName.endsWith(".js") && !fileName.startsWith("._"),
);

if (jsFiles.length === 0) {
  console.error("Không tìm thấy tệp JavaScript nào trong dist/assets.");
  process.exit(1);
}

let totalGzipBytes = 0;

for (const fileName of jsFiles) {
  const filePath = path.join(assetsDir, fileName);
  const gzipSize = gzipSync(readFileSync(filePath)).length;
  totalGzipBytes += gzipSize;
}

const totalKb = (totalGzipBytes / 1024).toFixed(2);
console.log(
  `Tổng dung lượng gzip JavaScript (${jsFiles.length} tệp): ${totalKb} KB (${totalGzipBytes} bytes) / giới hạn 200.00 KB`,
);

if (totalGzipBytes > MAX_GZIP_BYTES) {
  console.error(
    `Vượt ngân sách hiệu năng: ${totalKb} KB > 200.00 KB (${MAX_GZIP_BYTES} bytes).`,
  );
  process.exit(1);
}
