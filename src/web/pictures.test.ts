import { readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { loadFortunes, loadLuckyItems } from "../server/content.ts";
import type { Concept } from "../shared/fortune.ts";
import { fortunePicture } from "./pictures.ts";

const fortunes = Object.values(loadFortunes("content/fortunes", ["ko"]));
const namesOf = (concept: Concept) =>
  fortunes.flatMap((byNumber) => [...byNumber.values()].map(({ text }) => text[concept].ko?.image));

test("꽃말 콘셉트의 모든 운세에 서로 다른 그림이 있다", () => {
  const names = namesOf("flower");
  for (const name of names) expect(fortunePicture(name), name).toContain("/flowers/");
  expect(new Set(names).size).toBe(names.length);
  expect(readdirSync("src/web/assets/flowers")).toHaveLength(names.length);
});

test("차 콘셉트의 모든 운세에 차 그림이 있고, 쓰지 않는 그림이 없다", () => {
  const names = namesOf("tea");
  for (const name of names) expect(fortunePicture(name), name).toContain("/teas/");
  expect(readdirSync("src/web/assets/teas")).toHaveLength(new Set(names).size);
});

test("모든 행운 아이템에 서로 다른 그림이 있고, 쓰지 않는 그림이 없다", () => {
  const names = loadLuckyItems("content/lucky-items.json", ["ko"]).map(({ image }) => image);
  for (const name of names) expect(fortunePicture(name), name).toContain("/lucky/");
  expect(new Set(names).size).toBe(names.length);
  expect(readdirSync("src/web/assets/lucky")).toHaveLength(names.length);
});

test("그림 이름이 없거나 모르는 이름이면 그림을 쓰지 않는다", () => {
  expect(fortunePicture(undefined)).toBeUndefined();
  expect(fortunePicture("flowers/unknown")).toBeUndefined();
});
