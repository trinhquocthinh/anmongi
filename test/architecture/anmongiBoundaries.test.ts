// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createEslintFixture,
  lintRealCode,
  type FixtureWorkspace,
} from "./eslintFixture";

function buildMaxLinesContent(lineCount: number): string {
  return Array.from(
    { length: lineCount },
    (_, index) => `export const line${index} = ${index};`,
  ).join("\n");
}

function buildLongFunctionContent(bodyLines: number): string {
  const body = Array.from(
    { length: bodyLines },
    (_, index) => `  total += ${index};`,
  ).join("\n");
  return `export function tooLong(): number {\n  let total = 0;\n${body}\n  return total;\n}\n`;
}

const FIXTURE_FILES: Record<string, string> = {
  "src/app/appConfig.ts": `export const appName = "anmongi";\n`,
  "src/features/meals/domain/mealEntity.ts": `export interface Meal { id: string; }\nexport const defaultMeal: Meal = { id: "m1" };\n`,
  "src/features/meals/application/mealUseCase.ts": `import { defaultMeal } from "@src/features/meals/domain/mealEntity";\nexport const loadMeal = () => defaultMeal;\n`,
  "src/features/meals/infrastructure/mealRepo.ts": `import { loadMeal } from "@src/features/meals/application/mealUseCase";\nexport const fetchMeal = () => loadMeal();\n`,
  "src/features/meals/presentation/components/MealCard.tsx": `export function MealCard() { return <div />; }\n`,
  "src/features/meals/presentation/pages/MealPage.tsx": `import { fetchMeal } from "@src/features/meals/infrastructure/mealRepo";\nexport function MealPage() { fetchMeal(); return <div />; }\n`,
  "src/features/meals/presentation/pages/MealCardPage.tsx": `import { MealCard } from "@src/features/meals/presentation/components/MealCard";\nexport function MealCardPage() { return <MealCard />; }\n`,
  "src/features/meals/application/useMealQuery.ts": `import { useState } from "react";\nimport { useQuery } from "@tanstack/react-query";\nexport function useMealQuery() { const [id] = useState("m1"); return useQuery({ queryKey: [id], queryFn: async () => id }); }\n`,

  "src/features/meals/domain/badReact.ts": `import { useState } from "react";\nexport const bad = useState;\n`,
  "src/features/meals/domain/badInfra.ts": `import { fetchMeal } from "@src/features/meals/infrastructure/mealRepo";\nexport const bad = fetchMeal;\n`,
  "src/features/meals/application/badInfra.ts": `import { fetchMeal } from "@src/features/meals/infrastructure/mealRepo";\nexport const bad = fetchMeal;\n`,
  "src/features/meals/application/badPresentation.ts": `import { MealCard } from "@src/features/meals/presentation/components/MealCard";\nexport const bad = MealCard;\n`,
  "src/features/meals/presentation/components/BadPageImport.tsx": `import { MealPage } from "@src/features/meals/presentation/pages/MealPage";\nexport const bad = MealPage;\n`,
  "src/features/meals/presentation/components/BadInfraImport.tsx": `import { fetchMeal } from "@src/features/meals/infrastructure/mealRepo";\nexport const bad = fetchMeal;\n`,
  "src/features/meals/presentation/hooks/badInfra.ts": `import { fetchMeal } from "@src/features/meals/infrastructure/mealRepo";\nexport const bad = fetchMeal;\n`,
  "src/features/meals/application/badRouter.ts": `import { useNavigate } from "react-router";\nexport const bad = useNavigate;\n`,
  "src/shared/utils/badFeature.ts": `import { defaultMeal } from "@src/features/meals/domain/mealEntity";\nexport const bad = defaultMeal;\n`,
  "src/shared/constants/badFeature.ts": `import { defaultMeal } from "@src/features/meals/domain/mealEntity";\nexport const bad = defaultMeal;\n`,
  "src/shared/enums/badFeature.ts": `import { defaultMeal } from "@src/features/meals/domain/mealEntity";\nexport const bad = defaultMeal;\n`,
  "src/features/meals/presentation/pages/BadAppImport.tsx": `import { appName } from "@src/app/appConfig";\nexport const bad = appName;\n`,
  "src/features/meals/infrastructure/badPresentation.ts": `import { MealCard } from "@src/features/meals/presentation/components/MealCard";\nexport const bad = MealCard;\n`,
  "src/shared/enums/badTsEnum.ts": `export enum MealType { Breakfast = "breakfast" }\n`,
  "src/shared/utils/tooManyLines.ts": buildMaxLinesContent(251),
  "src/shared/utils/tooLongFunction.ts": buildLongFunctionContent(57),
};

describe("TC-136 [SPEC-050]: Kiểm tra ranh giới kiến trúc frontend bằng ESLint", () => {
  let workspace: FixtureWorkspace;

  beforeAll(() => {
    workspace = createEslintFixture(FIXTURE_FILES);
  });

  afterAll(() => {
    workspace?.cleanup();
  });

  const violationCases: Array<[string, string, string]> = [
    [
      "domain không được import react",
      "src/features/meals/domain/badReact.ts",
      "no-restricted-imports",
    ],
    [
      "domain không được import infrastructure",
      "src/features/meals/domain/badInfra.ts",
      "import/no-restricted-paths",
    ],
    [
      "application không được import infrastructure",
      "src/features/meals/application/badInfra.ts",
      "import/no-restricted-paths",
    ],
    [
      "application không được import presentation",
      "src/features/meals/application/badPresentation.ts",
      "import/no-restricted-paths",
    ],
    [
      "component không được import page",
      "src/features/meals/presentation/components/BadPageImport.tsx",
      "import/no-restricted-paths",
    ],
    [
      "component không được import infrastructure",
      "src/features/meals/presentation/components/BadInfraImport.tsx",
      "import/no-restricted-paths",
    ],
    [
      "phần presentation ngoài pages không được import infrastructure",
      "src/features/meals/presentation/hooks/badInfra.ts",
      "import/no-restricted-paths",
    ],
    [
      "application không được import react-router",
      "src/features/meals/application/badRouter.ts",
      "no-restricted-imports",
    ],
    [
      "shared/utils không được import features",
      "src/shared/utils/badFeature.ts",
      "import/no-restricted-paths",
    ],
    [
      "shared/constants không được import features",
      "src/shared/constants/badFeature.ts",
      "import/no-restricted-paths",
    ],
    [
      "shared/enums không được import features",
      "src/shared/enums/badFeature.ts",
      "import/no-restricted-paths",
    ],
    [
      "feature không được import app",
      "src/features/meals/presentation/pages/BadAppImport.tsx",
      "import/no-restricted-paths",
    ],
    [
      "infrastructure không được import presentation",
      "src/features/meals/infrastructure/badPresentation.ts",
      "import/no-restricted-paths",
    ],
    [
      "cấm khai báo TypeScript enum",
      "src/shared/enums/badTsEnum.ts",
      "no-restricted-syntax",
    ],
    [
      "cấm file vượt quá 250 dòng (251 dòng)",
      "src/shared/utils/tooManyLines.ts",
      "max-lines",
    ],
    [
      "cấm hàm vượt quá 60 dòng (61 dòng)",
      "src/shared/utils/tooLongFunction.ts",
      "max-lines-per-function",
    ],
  ];

  it.each(violationCases)(
    "TC-136 [SPEC-050]: bắt vi phạm %s",
    (_label, filePath, expectedRuleId) => {
      const result = workspace.results.get(filePath);
      expect(result).toBeDefined();
      const ruleIds = result?.messages.map((msg) => msg.ruleId) ?? [];
      expect(ruleIds).toContain(expectedRuleId);
    },
  );

  const allowedCases: Array<[string, string]> = [
    [
      "hook application được import react và @tanstack/react-query",
      "src/features/meals/application/useMealQuery.ts",
    ],
    [
      "application được import domain",
      "src/features/meals/application/mealUseCase.ts",
    ],
    [
      "infrastructure được import application",
      "src/features/meals/infrastructure/mealRepo.ts",
    ],
    [
      "page được import infrastructure",
      "src/features/meals/presentation/pages/MealPage.tsx",
    ],
    [
      "page được import component",
      "src/features/meals/presentation/pages/MealCardPage.tsx",
    ],
  ];

  it.each(allowedCases)(
    "TC-136 [SPEC-050]: cho phép %s không có lỗi",
    (_label, filePath) => {
      const result = workspace.results.get(filePath);
      expect(result).toBeDefined();
      expect(result?.errorCount).toBe(0);
    },
  );

  it("TC-136 [SPEC-050]: không có ca fixture nào gặp thông điệp Resolve error", () => {
    const resolveErrors = workspace.allResults.flatMap((file) =>
      file.messages.filter((msg) => msg.message.includes("Resolve error")),
    );
    expect(resolveErrors).toEqual([]);
  });

  it("TC-136 [SPEC-050]: mã nguồn thật trên src, test, scripts có tổng errorCount bằng 0", () => {
    const realResults = lintRealCode();
    const totalErrors = realResults.reduce(
      (sum, file) => sum + file.errorCount,
      0,
    );
    expect(totalErrors).toBe(0);
  });
});
