import { expect, it } from "vitest";
import { wrapText } from "./wrap.ts";

const measure = (text: string) => text.length;

it("띄어쓰기에서 줄을 바꾼다", () => {
  expect(wrapText("천 리 길도 한 걸음부터", 7, measure)).toEqual(["천 리 길도", "한 걸음부터"]);
});

it("너비보다 긴 단어만 안에서 자른다", () => {
  expect(wrapText("가 나다라마바 사", 3, measure)).toEqual(["가", "나다라", "마바", "사"]);
});

it("빈 글이면 줄이 없다", () => {
  expect(wrapText("  ", 3, measure)).toEqual([]);
});
