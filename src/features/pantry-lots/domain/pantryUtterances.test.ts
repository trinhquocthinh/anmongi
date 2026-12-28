import { expect, it } from "vitest";
import { pantryUtterances } from "../../../../test/pantryUtterances";
import { parsePantryText } from "./parsePantryText";

it("[SPEC-013] TC-141–TC-146 đạt 95% và không tự chọn sai trong bộ câu độc lập", () => {
  let correctItems = 0;
  let totalItems = 0;
  const wrongWithoutAsking: {
    text: string;
    label: string;
    expected: string | undefined;
    actual: string;
  }[] = [];
  for (const { text, expected } of pantryUtterances) {
    const actual = parsePantryText(text);
    totalItems += Math.max(expected.length, actual.length);
    actual.forEach((item, index) => {
      const code =
        item.kind === "MATCHED"
          ? item.product.code
          : item.kind === "DRY_GOODS"
            ? "-"
            : "?";
      if (code === expected[index]) correctItems++;
      else if (item.kind === "MATCHED")
        wrongWithoutAsking.push({
          text,
          label: item.label,
          expected: expected[index],
          actual: code,
        });
    });
  }
  expect(wrongWithoutAsking).toEqual([]);
  expect(totalItems).toBeGreaterThan(0);
  expect(correctItems / totalItems).toBeGreaterThanOrEqual(0.95);
});
