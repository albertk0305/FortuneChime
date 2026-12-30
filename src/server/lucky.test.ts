import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { loadLuckyItems } from "./content.ts";
import { pickLuckyItem } from "./lucky.ts";
import { hashToken } from "./token.ts";

const items = loadLuckyItems("content/lucky-items.json", ["ko"]);

it("목록에 같은 아이템이 두 번 나오지 않는다", () => {
  expect(new Set(items.map((item) => item.ko)).size).toBe(items.length);
});

const dayAfter = (start: string, days: number) =>
  new Date(Date.parse(start) + days * 86_400_000).toISOString().slice(0, 10);
const cycleOf = (userId: number, start: string) =>
  items.map((_, index) => pickLuckyItem(items, hashToken(`${userId}`), dayAfter(start, index)).ko);

it("같은 사람은 같은 날 늘 같은 것이 나오고, 언제 시작해도 목록을 다 돌 때까지 겹치지 않는다", () => {
  for (const start of ["2027-01-01", "2027-02-17"]) {
    const cycle = cycleOf(7, start);
    expect(cycle).toEqual(cycleOf(7, start));
    expect(new Set(cycle).size).toBe(items.length);
  }
});

it("도는 순서가 사람마다 다르다", () => {
  const nextOfFirst = Array.from({ length: 50 }, (_, index) => {
    const cycle = cycleOf(index + 1, "2027-01-01");
    return cycle[(cycle.indexOf(items[0]!.ko) + 1) % cycle.length];
  });
  expect(new Set(nextOfFirst).size).toBeGreaterThan(25);
});

it("같은 날 특정 아이템에 몰리지 않는다", () => {
  const counts = new Map<string | undefined, number>();
  for (let userId = 1; userId <= 10_000; userId++) {
    const { ko } = pickLuckyItem(items, hashToken(`${userId}`), "2027-01-01");
    counts.set(ko, (counts.get(ko) ?? 0) + 1);
  }
  expect(counts.size).toBe(items.length);
  expect(Math.max(...counts.values())).toBeLessThan((10_000 / items.length) * 1.6);
});

it("켜 둔 언어의 이름이 없으면 켜지지 않는다", () => {
  expect(loadLuckyItems("content/lucky-items.json", ["ko", "en"])).toHaveLength(items.length);
  const path = join(mkdtempSync(join(tmpdir(), "lucky-")), "items.json");
  writeFileSync(path, JSON.stringify([{ ko: "안경", image: "glasses" }]));
  expect(() => loadLuckyItems(path, ["ko", "en"])).toThrow("en 이름이 없습니다");
});
