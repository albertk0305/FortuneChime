import { expect, it } from "vitest";
import { parseConcept } from "./concept.ts";

it("저장된 콘셉트를 쓰고, 없거나 모르는 값이면 속담과 격언을 쓴다", () => {
  expect(parseConcept("flower")).toBe("flower");
  expect(parseConcept(null)).toBe("proverb");
  expect(parseConcept("star")).toBe("proverb");
});
