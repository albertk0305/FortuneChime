import { expect, it } from "vitest";
import { loadLuckyItems } from "./content.ts";
import { pickLuckyItem } from "./lucky.ts";

const items = loadLuckyItems("content/lucky-items.json", ["ko"]);

it("목록에 같은 아이템이 두 번 나오지 않는다", () => {
  expect(new Set(items.map((item) => item.ko)).size).toBe(items.length);
});

it("같은 날에도 사람마다 다르고, 목록을 다 돌 때까지 날마다 다르다", () => {
  const people = items.map((_, index) => pickLuckyItem(items, index + 1, "2027-01-01"));
  expect(new Set(people).size).toBe(items.length);

  const start = Date.parse("2027-01-01");
  const days = items.map((_, index) =>
    pickLuckyItem(items, 7, new Date(start + index * 86_400_000).toISOString().slice(0, 10)),
  );
  expect(new Set(days).size).toBe(items.length);
});

it("켜 둔 언어의 이름이 없으면 켜지지 않는다", () => {
  expect(() => loadLuckyItems("content/lucky-items.json", ["ko", "en"])).toThrow("en 이름이 없습니다");
});
