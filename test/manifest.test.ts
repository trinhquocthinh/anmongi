import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Web App Manifest", () => {
  it("có đủ trường bắt buộc trong public/manifest.webmanifest", () => {
    const raw = readFileSync(
      path.resolve("public/manifest.webmanifest"),
      "utf8",
    );
    const manifest = JSON.parse(raw) as Record<string, unknown>;

    expect(manifest).toEqual({
      name: "anmongi",
      short_name: "anmongi",
      lang: "vi",
      start_url: "/today",
      scope: "/",
      display: "standalone",
      background_color: "#FAF8F5",
      theme_color: "#FAF8F5",
      icons: [
        {
          src: "/welcome-assets/logo-anmongi.webp",
          sizes: "320x320",
          type: "image/webp",
        },
      ],
    });
  });

  it("gắn link manifest vào index.html và không gắn vào welcome.html", () => {
    const indexHtml = readFileSync(path.resolve("index.html"), "utf8");
    const welcomeHtml = readFileSync(
      path.resolve("public/welcome.html"),
      "utf8",
    );

    expect(indexHtml).toContain(
      '<link rel="manifest" href="/manifest.webmanifest"',
    );
    expect(welcomeHtml).not.toContain('rel="manifest"');
  });
});
