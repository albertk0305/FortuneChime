import { expect, it } from "vitest";
import { chooseLanguage } from "./index.ts";

it("고른 언어, 브라우저 언어 순으로 켜 둔 언어 안에서 정한다", () => {
  expect(chooseLanguage(["ko", "en"], null, "ko-KR")).toBe("ko");
  expect(chooseLanguage(["ko", "en"], null, "ja-JP")).toBe("en");
  expect(chooseLanguage(["ko", "en"], "ko", "en-US")).toBe("ko");
  expect(chooseLanguage(["ko"], "en", "en-US")).toBe("ko");
});
