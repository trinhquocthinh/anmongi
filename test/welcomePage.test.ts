import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const WELCOME_HTML = readFileSync(path.resolve("public/welcome.html"), "utf8");
const WELCOME_JS = readFileSync(
  path.resolve("public/welcome-assets/welcome.js"),
  "utf8",
);

function runWelcomePage(urlPath: string, stripSlideshow = false) {
  const html = stripSlideshow
    ? WELCOME_HTML.replace('id="mascot-frame"', 'id="missing-frame"')
    : WELCOME_HTML;

  window.history.replaceState({}, "", `${window.location.origin}${urlPath}`);
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: () => ({ matches: true }),
  });

  const parsed = new DOMParser().parseFromString(html, "text/html");
  document.title = parsed.title;
  document.body.replaceChildren(...Array.from(parsed.body.childNodes));

  new Function(WELCOME_JS)();

  const googleLink = document.querySelector(
    'a[href*="/api/auth/start?method=google"]',
  );
  const managedLink = document.querySelector(
    'a[href*="/api/auth/start?method=managed"]',
  );
  return { googleLink, managedLink };
}

describe("K00 welcome.html và welcome.js", () => {
  afterEach(() => {
    window.history.replaceState({}, "", "/");
    document.body.replaceChildren();
  });

  it("giữ đúng title, hai nút đăng nhập, ghi chú tài khoản và đổi / sang /today", () => {
    const { googleLink, managedLink } = runWelcomePage("/");

    expect(document.title).toBe("anmongi của famizi");
    expect(googleLink?.textContent).toContain("Đăng nhập bằng Google");
    expect(managedLink?.textContent).toContain("Đăng nhập tài khoản famizi");
    expect(document.body.textContent).toContain(
      "Hai cách đăng nhập là hai tài khoản khác nhau",
    );
    expect(googleLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=google&returnTo=%2Ftoday",
    );
    expect(managedLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=managed&returnTo=%2Ftoday",
    );
  });

  it("đưa về /today khi mở thẳng /welcome.html, để đăng nhập xong không quay lại trang chào", () => {
    const { googleLink, managedLink } = runWelcomePage("/welcome.html?a=1");

    expect(googleLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=google&returnTo=%2Ftoday",
    );
    expect(managedLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=managed&returnTo=%2Ftoday",
    );
  });

  it("giữ đường dẫn hợp lệ /pantry và bỏ hash", () => {
    const { googleLink, managedLink } = runWelcomePage("/pantry#section-1");

    expect(googleLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=google&returnTo=%2Fpantry",
    );
    expect(managedLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=managed&returnTo=%2Fpantry",
    );
  });

  it("giữ prefillText dài 200 ký tự tiếng Việt khi bản decodeURI <= 700 byte UTF-8", () => {
    const vietnamese200 = "ế".repeat(200);
    const expectedPath = `/shopping-list?prefillText=${vietnamese200}`;
    const { googleLink, managedLink } = runWelcomePage(expectedPath);

    expect(googleLink?.getAttribute("href")).toBe(
      `/api/auth/start?method=google&returnTo=${encodeURIComponent(expectedPath)}`,
    );
    expect(managedLink?.getAttribute("href")).toBe(
      `/api/auth/start?method=managed&returnTo=${encodeURIComponent(expectedPath)}`,
    );
  });

  it("giữ nguyên bản mã hóa khi prefillText có xuống dòng", () => {
    const pathWithNewline =
      "/shopping-list?prefillText=tr%E1%BB%A9ng%0As%E1%BB%AFa";
    const { googleLink } = runWelcomePage(pathWithNewline);

    expect(googleLink?.getAttribute("href")).toBe(
      `/api/auth/start?method=google&returnTo=${encodeURIComponent(pathWithNewline)}`,
    );
  });

  it("đưa về /today khi prefillText quá dài chỉ có dấu Latin-1, vì máy chủ sẽ làm hỏng chữ", () => {
    const { googleLink } = runWelcomePage(
      `/shopping-list?prefillText=${"cà phê ".repeat(40)}`,
    );

    expect(googleLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=google&returnTo=%2Ftoday",
    );
  });

  it("đưa về /today khi đường dẫn là //evil.example, quá dài hoặc % hỏng", () => {
    const evil = runWelcomePage("//evil.example");
    expect(evil.googleLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=google&returnTo=%2Ftoday",
    );

    const tooLong = runWelcomePage(
      `/shopping-list?prefillText=${"a".repeat(701)}`,
    );
    expect(tooLong.googleLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=google&returnTo=%2Ftoday",
    );

    const brokenPercent = runWelcomePage("/shopping-list?prefillText=%E0%A4%A");
    expect(brokenPercent.googleLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=google&returnTo=%2Ftoday",
    );
  });

  it("vẫn cập nhật returnTo kể cả khi phần slideshow return sớm", () => {
    const { googleLink, managedLink } = runWelcomePage("/pantry", true);

    expect(googleLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=google&returnTo=%2Fpantry",
    );
    expect(managedLink?.getAttribute("href")).toBe(
      "/api/auth/start?method=managed&returnTo=%2Fpantry",
    );
  });
});
