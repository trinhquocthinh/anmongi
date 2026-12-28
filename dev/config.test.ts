// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { createServer, resolveConfig } from "vite";
import { kitchenStatusDtoSchema } from "@trinhquocthinh/contracts";
import { send } from "./testClient";

afterEach(() => {
  vi.unstubAllEnvs();
});

it("Vite nạp SSR middleware trước nội bộ, mock không có proxy", async () => {
  vi.stubEnv("ANMONGI_DEV_API", "");
  const server = await createServer({
    mode: "development",
    cacheDir: "node_modules/.cache/anmongi-dev-checks/vite",
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    logLevel: "silent",
  });
  try {
    expect(server.config.mode).toBe("development");
    expect(
      server.config.plugins.some((plugin) => plugin.name === "anmongi-dev"),
    ).toBe(true);
    expect(server.config.server.proxy).toBeUndefined();
    const stack = server.middlewares.stack
      .map((layer) => layer.handle)
      .filter((handle) => typeof handle === "function");
    const devIndex = stack.findIndex((handle) => !handle.name);
    expect(devIndex).toBeGreaterThanOrEqual(0);
    expect(devIndex).toBeLessThan(
      stack.findIndex((handle) => handle.name === "viteServePublicMiddleware"),
    );
    const response = await send(
      stack[devIndex] as Parameters<typeof send>[0],
      "/api/v1/kitchen/status",
      { headers: { Cookie: "anmongi_mock_session=1" } },
    );
    expect(response.status).toBe(200);
    expect(
      kitchenStatusDtoSchema.parse(await response.json()).hasKitchenProfile,
    ).toBe(true);
  } finally {
    await server.close();
  }
});

it("backend giữ đủ hai proxy; build, test, preview không bật middleware", async () => {
  vi.stubEnv("ANMONGI_DEV_API", "backend");
  const config = await resolveConfig({}, "serve", "development");
  expect(config.server.proxy).toEqual({
    "/api/v1/kitchen": "http://localhost:3001",
    "/api": "http://localhost:3000",
  });
  for (const [command, mode, preview] of [
    ["build", "production", false],
    ["serve", "test", false],
    ["serve", "development", true],
  ] as const) {
    const resolved = await resolveConfig({}, command, mode, mode, preview);
    expect(
      resolved.plugins.some((plugin) => plugin.name === "anmongi-dev"),
    ).toBe(false);
  }
});
