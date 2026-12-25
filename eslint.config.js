import path from "node:path";
import { fileURLToPath } from "node:url";
import js from "@eslint/js";
import importPlugin from "eslint-plugin-import";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const configDir = path.dirname(fileURLToPath(import.meta.url));

const restrictedPathZones = [
  {
    target: "src/features/*/domain/**",
    from: [
      "src/features/*/application/**",
      "src/features/*/infrastructure/**",
      "src/features/*/presentation/**",
      "src/app/**",
      "src/shared/api/**",
      "src/shared/components/**",
      "src/shared/offline/**",
    ],
    message:
      "Tầng domain chỉ được chứa nghiệp vụ thuần, không được import application, infrastructure, presentation, app hoặc shared/api, shared/components, shared/offline.",
  },
  {
    target: "src/features/*/application/**",
    from: [
      "src/features/*/infrastructure/**",
      "src/features/*/presentation/**",
      "src/app/**",
      "src/shared/api/**",
      "src/shared/offline/**",
      "src/shared/components/**",
    ],
    message:
      "Tầng application không được import infrastructure, presentation, app hoặc shared/api, shared/offline, shared/components.",
  },
  {
    target: "src/features/*/infrastructure/**",
    from: ["src/features/*/presentation/**", "src/app/**"],
    message: "Tầng infrastructure không được import presentation hoặc app.",
  },
  {
    target: "src/features/*/presentation/components/**",
    from: ["src/features/*/presentation/pages/**"],
    message: "Component không được import page.",
  },
  {
    target: "src/features/*/presentation/!(pages)/**",
    from: ["src/features/*/infrastructure/**"],
    message: "Chỉ presentation/pages được import infrastructure.",
  },
  {
    target: "src/shared/**",
    from: ["src/features/**", "src/app/**"],
    message: "Thư mục shared không được import features hoặc app.",
  },
  {
    target: "src/features/**",
    from: ["src/app/**"],
    message: "Thư mục features không được import app.",
  },
];

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      ".yarn/**",
      "coverage/**",
      "test-results/**",
      "public/**",
      "**/._*",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    plugins: {
      import: importPlugin,
    },
    settings: {
      "import/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: path.join(configDir, "tsconfig.json"),
        },
      },
    },
    rules: {
      "max-lines": [
        "error",
        { max: 250, skipBlankLines: true, skipComments: true },
      ],
      "max-lines-per-function": [
        "error",
        { max: 60, skipBlankLines: true, skipComments: true },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "TSEnumDeclaration",
          message:
            'Không dùng TypeScript enum; hãy dùng union với "as const" và tách mỗi union một file.',
        },
      ],
      "import/no-restricted-paths": [
        "error",
        {
          basePath: configDir,
          zones: restrictedPathZones,
        },
      ],
    },
  },
  {
    files: [
      "src/features/*/domain/**/*.{ts,tsx}",
      "src/shared/{utils,constants,enums}/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react",
              message: "Tầng domain và shared thuần không được import react.",
            },
            {
              name: "react-dom",
              message:
                "Tầng domain và shared thuần không được import react-dom.",
            },
            {
              name: "react-router",
              message:
                "Tầng domain và shared thuần không được import react-router.",
            },
          ],
          patterns: [
            {
              group: ["react/*", "react-dom/*", "@tanstack/*"],
              message:
                "Tầng domain và shared thuần không được import react/*, react-dom/* hoặc @tanstack/*.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/*/application/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["react-dom", "react-router"].map((name) => ({
            name,
            message:
              "Tầng application không được import react-dom, react-router.",
          })),
        },
      ],
    },
  },
  {
    files: ["**/*.test.{ts,tsx}"],
    rules: {
      "max-lines-per-function": "off",
    },
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
      },
    },
  },
);
