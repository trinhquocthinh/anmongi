import os from "node:os";
import path from "node:path";
import process from "node:process";
import { defineConfig } from "@playwright/test";

// Khi đỏ, Playwright chụp nội dung trang vào error-context: không lưu dữ liệu của hộ.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = "1";

export default defineConfig({
  testDir: "./e2e",
  testMatch: [
    "prefillPrivacy.spec.ts",
    "logoutAndOffline.spec.ts",
    "bffMultiTab.spec.ts",
    "securityAudit.spec.ts",
  ],
  outputDir: path.join(os.tmpdir(), "anmongi-sit-results"),
  workers: 1,
  retries: 0,
  timeout: 90_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.SIT_REPORT_FILE
    ? [["list"], ["json", { outputFile: process.env.SIT_REPORT_FILE }]]
    : [["list"]],
  use: {
    baseURL: process.env.SIT_BASE_URL ?? "https://anmongi-sit.toniboy.io.vn",
    channel: "chrome",
    serviceWorkers: "allow",
    trace: "off",
    video: "off",
    screenshot: "off",
  },
});
