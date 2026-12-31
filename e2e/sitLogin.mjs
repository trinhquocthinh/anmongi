import process from "node:process";
import console from "node:console";
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { mkdtemp, realpath, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
import { chromium } from "@playwright/test";

const accountsHost = "accounts-sit.toniboy.io.vn";
const hosts = new Set([
  accountsHost,
  "anmongi-sit.toniboy.io.vn",
  "anpurr-sit.toniboy.io.vn",
]);
const repo = await realpath(fileURLToPath(new URL("..", import.meta.url)));

async function authDirectory() {
  if (!process.env.SIT_AUTH_DIR)
    throw new Error("Đặt SIT_AUTH_DIR tới thư mục riêng đã tạo ngoài repo.");
  const dir = await realpath(process.env.SIT_AUTH_DIR);
  const relative = path.relative(repo, dir);
  if (!relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
    throw new Error("SIT_AUTH_DIR phải nằm ngoài repo.");
  return dir;
}

async function authorizeURL() {
  const origin =
    process.env.SIT_BASE_URL ?? "https://anmongi-sit.toniboy.io.vn";
  const response = await globalThis.fetch(
    `${origin}/api/auth/start?returnTo=/today`,
    {
      redirect: "manual",
    },
  );
  const location = response.headers.get("location");
  if (response.status !== 302 || !location)
    throw new Error("Không lấy được đường đăng nhập SIT.");
  const url = new URL(location);
  if (url.protocol !== "https:" || url.hostname !== accountsHost)
    throw new Error("Sai host accounts SIT.");
  return url.href;
}

let chrome;

// Ngắt giữa chừng không được để lại profile đã đăng nhập.
function cleanOnInterrupt(profile) {
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.once(signal, () => {
      chrome?.kill("SIGKILL");
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
      process.exit(1);
    });
}

async function manualChrome(profile, url) {
  const executable =
    process.env.SIT_CHROME_PATH ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  console.log(
    "Tự đăng nhập tài khoản đã chọn, rồi thoát hẳn cửa sổ Chrome riêng này.",
  );
  await new Promise((resolve, reject) => {
    chrome = spawn(
      executable,
      [
        `--user-data-dir=${profile}`,
        "--use-mock-keychain",
        "--password-store=basic",
        "--no-first-run",
        "--no-default-browser-check",
        url,
      ],
      { stdio: "ignore" },
    );
    chrome.once("error", () =>
      reject(new Error("Không mở được Google Chrome.")),
    );
    chrome.once("exit", (code) =>
      code === 0 ? resolve() : reject(new Error("Chrome kết thúc bất thường.")),
    );
  });
}

async function saveSession(profile, dir, account) {
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chrome",
    headless: true,
    args: [
      "--use-mock-keychain",
      "--password-store=basic",
      "--restore-last-session",
    ],
  });
  const temporary = path.join(dir, `.sit-${account}-${process.pid}.json`);
  try {
    const state = await context.storageState();
    const cookies = state.cookies.filter((cookie) => hosts.has(cookie.domain));
    if (
      !cookies.some(
        (c) => c.domain === accountsHost && c.name === "__Host-famizi_central",
      )
    )
      throw new Error("Chưa có phiên trung tâm SIT; đăng nhập lại.");
    await writeFile(temporary, JSON.stringify({ cookies, origins: [] }), {
      mode: 0o600,
      flag: "wx",
    });
    await rename(temporary, path.join(dir, `${account}.json`));
    console.log(`Đã lưu phiên ${account.toUpperCase()} quyền 0600 ngoài repo.`);
  } finally {
    await rm(temporary, { force: true });
    await context.close();
  }
}

async function main() {
  const account = process.argv[2];
  if (account !== "a" && account !== "b")
    throw new Error("Cách chạy: node e2e/sitLogin.mjs a (hoặc b).");
  const dir = await authDirectory();
  const url = await authorizeURL();
  const profile = await mkdtemp(path.join(os.tmpdir(), "anmongi-sit-login-"));
  cleanOnInterrupt(profile);
  try {
    await manualChrome(profile, url);
    await saveSession(profile, dir, account);
  } finally {
    await rm(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}

main().catch(() => {
  console.error(
    "Không lưu được phiên; kiểm tra SIT_AUTH_DIR ngoài repo, tài khoản a/b, Chrome và kết nối SIT.",
  );
  process.exitCode = 1;
});
