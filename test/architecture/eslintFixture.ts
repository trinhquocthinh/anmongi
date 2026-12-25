import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface EslintMessage {
  ruleId: string | null;
  severity: number;
  message: string;
  line: number;
}

export interface EslintFileResult {
  filePath: string;
  errorCount: number;
  messages: EslintMessage[];
}

export interface FixtureWorkspace {
  dir: string;
  results: Map<string, EslintFileResult>;
  allResults: EslintFileResult[];
  cleanup: () => void;
}

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

export function runEslint(cwd: string, targets: string[]): EslintFileResult[] {
  const eslintBin = path.join(cwd, "node_modules/eslint/bin/eslint.js");
  const proc = spawnSync(
    process.execPath,
    [eslintBin, "--format", "json", ...targets],
    {
      cwd,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    },
  );

  if (proc.error) {
    throw proc.error;
  }

  const rawOutput = proc.stdout.trim();
  if (!rawOutput) {
    throw new Error(`ESLint không trả về JSON: ${proc.stderr}`);
  }

  return JSON.parse(rawOutput) as EslintFileResult[];
}

export function createEslintFixture(
  files: Record<string, string>,
): FixtureWorkspace {
  const dir = mkdtempSync(
    path.join(realpathSync(os.tmpdir()), "anmongi-arch-"),
  );

  copyFileSync(
    path.join(repoRoot, "eslint.config.js"),
    path.join(dir, "eslint.config.js"),
  );
  copyFileSync(
    path.join(repoRoot, "tsconfig.json"),
    path.join(dir, "tsconfig.json"),
  );
  writeFileSync(
    path.join(dir, "package.json"),
    JSON.stringify({ type: "module" }),
    "utf8",
  );
  symlinkSync(
    path.join(repoRoot, "node_modules"),
    path.join(dir, "node_modules"),
  );

  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.join(dir, relPath);
    mkdirSync(path.dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, content, "utf8");
  }

  const allResults = runEslint(dir, ["src"]);
  const results = new Map<string, EslintFileResult>();
  for (const item of allResults) {
    const rel = path.relative(dir, item.filePath).split(path.sep).join("/");
    results.set(rel, item);
  }

  return {
    dir,
    results,
    allResults,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

export function lintRealCode(): EslintFileResult[] {
  return runEslint(repoRoot, ["src", "test", "scripts"]);
}
