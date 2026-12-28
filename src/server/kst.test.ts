import { expect, it } from "vitest";
import { lastWeek } from "./kst.ts";

it("지난주는 월요일부터 일요일까지다", () => {
  const expected = { start: "2026-12-28", end: "2027-01-03" };
  expect(lastWeek("2027-01-04")).toEqual(expected); // 월요일
  expect(lastWeek("2027-01-10")).toEqual(expected); // 일요일
  expect(lastWeek("2027-01-11")).toEqual({ start: "2027-01-04", end: "2027-01-10" });
});
