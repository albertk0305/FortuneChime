import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadFortunes, mergeConcepts, parseFortunes } from "./content.ts";

type Entry = { number: number; grade: string; text: Record<string, unknown> };
const love = (): Entry[] => JSON.parse(readFileSync("content/fortunes/proverb/love.json", "utf8"));

describe("운세 문구 파일", () => {
  it("레포의 콘셉트마다 문구 120개가 검사를 통과한다", () => {
    const fortunes = loadFortunes("content/fortunes", ["ko", "en"]);
    expect(Object.values(fortunes).map((map) => map.size)).toEqual([20, 20, 20, 20, 20, 20]);
  });

  it("번호가 빠지거나 겹치면 거절한다", () => {
    expect(() => parseFortunes(love().slice(1), ["ko"], "love")).toThrow("19개");
    const duplicated = love();
    duplicated[1]!.number = 1;
    expect(() => parseFortunes(duplicated, ["ko"], "love")).toThrow("1번이 두 번");
  });

  it("등급별 개수가 다르면 거절한다", () => {
    const entries = love();
    entries.find((entry) => entry.grade === "daikyo")!.grade = "daikichi";
    expect(() => parseFortunes(entries, ["ko"], "love")).toThrow("daikichi가 4개");
  });

  it("켜 둔 언어의 문구가 없으면 거절한다", () => {
    const entries = love();
    delete entries[4]!.text.en;
    expect(() => parseFortunes(entries, ["ko", "en"], "love")).toThrow("en 문구가 없습니다");
  });

  it("꽃말 콘셉트에는 꽃말이 꼭 있어야 하고, 속담과 격언에는 넣을 수 없다", () => {
    const entries = love();
    expect(() => parseFortunes(entries, ["ko"], "love", "flower")).toThrow("형식이 틀렸습니다");
    for (const entry of entries) entry.text = { ko: { summary: "s", meaning: "m", image: "rose", detail: "d" } };
    expect(parseFortunes(entries, ["ko"], "love", "flower").size).toBe(20);
    expect(() => parseFortunes(entries, ["ko"], "love")).toThrow("형식이 틀렸습니다");
  });

  it("그림 이름에는 콘셉트마다 다른 폴더를 붙인다", () => {
    const { love } = loadFortunes("content/fortunes", ["ko"]);
    expect(love.get(9)!.text.tea.ko!.image).toBe("teas/cherry-blossom");
    expect(love.get(9)!.text.flower.ko!.image).toMatch(/^flowers\//);
  });

  it("같은 번호의 등급이 콘셉트마다 다르면 거절한다", () => {
    const proverb = parseFortunes(love(), ["ko"], "love");
    const entries = love();
    const [first, second] = [entries[0]!, entries.find((entry) => entry.grade !== entries[0]!.grade)!];
    [first.grade, second.grade] = [second.grade, first.grade];
    const swapped = parseFortunes(entries, ["ko"], "love");
    for (const concept of ["flower", "tea"]) {
      const byConcept = { proverb, flower: proverb, tea: proverb, [concept]: swapped };
      expect(() => mergeConcepts(byConcept, "love")).toThrow("등급이 콘셉트마다 다릅니다");
    }
  });

  it("출처는 있을 때만 싣고, 빈 출처는 거절한다", () => {
    const entries = love();
    entries[0]!.text.ko = { summary: "s", detail: "d" };
    entries[1]!.text.ko = { summary: "s", source: "『논어』", detail: "d" };
    const fortunes = parseFortunes(entries, ["ko"], "love");
    expect(fortunes.get(1)!.text.ko).not.toHaveProperty("source");
    expect(fortunes.get(2)!.text.ko).toHaveProperty("source", "『논어』");

    entries[1]!.text.ko = { summary: "s", source: " ", detail: "d" };
    expect(() => parseFortunes(entries, ["ko"], "love")).toThrow("형식이 틀렸습니다");
  });

  it("꺼 둔 언어의 문구는 내보내지 않는다", () => {
    const entries = love();
    for (const entry of entries) entry.text.en = { summary: "s", detail: "d" };
    expect(parseFortunes(entries, ["ko"], "love").get(1)!.text).not.toHaveProperty("en");
  });
});
