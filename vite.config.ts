import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "anmongi-dev",
      apply: (_config, { command, mode, isPreview }) =>
        command === "serve" && mode === "development" && !isPreview,
      async configureServer(server) {
        const { createDevMiddleware } =
          await server.ssrLoadModule("/dev/middleware.ts");
        server.middlewares.use(
          createDevMiddleware({
            backend: process.env.ANMONGI_DEV_API === "backend",
            newKitchen: process.env.ANMONGI_DEV_NEW_KITCHEN === "1",
            root: server.config.root,
          }),
        );
      },
    },
  ],
  resolve: {
    alias: {
      "@src": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5175,
    strictPort: true,
    ...(process.env.ANMONGI_DEV_API === "backend"
      ? {
          proxy: {
            "/api/v1/kitchen": "http://localhost:3001",
            "/api": "http://localhost:3000",
          },
        }
      : {}),
  },
  build: {
    outDir: "dist",
    manifest: true,
    rolldownOptions: {
      input: {
        app: fileURLToPath(new URL("./index.html", import.meta.url)),
        sw: fileURLToPath(
          new URL("./src/sw/serviceWorker.ts", import.meta.url),
        ),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === "sw" ? "sw.js" : "assets/[name]-[hash].js",
      },
      treeshake: {
        // Contracts chỉ khai báo schema/hằng số; package.json thiếu "sideEffects" nên vẫn gói phần không dùng.
        moduleSideEffects: [
          { test: /@trinhquocthinh\/contracts\/dist\//, sideEffects: false },
        ],
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["test/setup.ts"],
    exclude: ["**/._*", "**/node_modules/**", "**/dist/**", "e2e/**"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["**/*.test.{ts,tsx}", "src/main.tsx", "**/._*"],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
