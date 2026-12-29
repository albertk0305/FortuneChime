import { readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { loadFortunes } from "../server/content.ts";
import { flowerImage } from "./flowers.ts";

test("꽃말 콘셉트의 모든 운세에 서로 다른 그림이 있다", () => {
  const fortunes = Object.values(loadFortunes("content/fortunes", ["ko"]));
  const names = fortunes.flatMap((byNumber) =>
    [...byNumber.values()].map(({ text }) => text.flower.ko?.image),
  );
  for (const name of names) expect(flowerImage(name), name).toBeTruthy();
  expect(new Set(names).size).toBe(names.length);
  expect(readdirSync("src/web/assets/flowers")).toHaveLength(names.length);
});

test("그림 이름이 없거나 모르는 이름이면 그림을 쓰지 않는다", () => {
  expect(flowerImage(undefined)).toBeUndefined();
  expect(flowerImage("unknown")).toBeUndefined();
});
