import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadFortunes, parseFortunes } from "./content.ts";

type Entry = { number: number; grade: string; text: Record<string, unknown> };
const love = (): Entry[] => JSON.parse(readFileSync("content/fortunes/love.json", "utf8"));

describe("운세 문구 파일", () => {
  it("레포의 문구 120개가 검사를 통과한다", () => {
    const fortunes = loadFortunes("content/fortunes", ["ko"]);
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
