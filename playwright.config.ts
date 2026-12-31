import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

// Chạy E2E trên bản build production với Chrome sẵn trên máy (không tải browser)
export default defineConfig({
  testDir: "./e2e",
  testIgnore: [
    "**/._*",
    "**/prefillPrivacy.spec.ts",
    "**/logoutAndOffline.spec.ts",
    "**/bffMultiTab.spec.ts",
    "**/securityAudit.spec.ts",
  ],
  outputDir: process.env.CI
    ? "test-results"
    : path.join(os.tmpdir(), "anmongi-playwright-results"),
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:4175",
    channel: "chrome",
    // page.route không thấy request do service worker gửi đi.
    serviceWorkers: "block",
  },
  webServer: {
    command: "yarn build && yarn vite preview --port 4175 --strictPort",
    url: "http://localhost:4175",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
