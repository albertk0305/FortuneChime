import { expect, it } from "vitest";
import { isInAppBrowser } from "./in-app.ts";

it("앱 안의 브라우저와 일반 브라우저를 구분한다", () => {
  const android = "Mozilla/5.0 (Linux; Android 15; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko)";
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";

  expect(isInAppBrowser(`${iphone} Mobile/15E148 KAKAOTALK 25.6.0`)).toBe(true);
  expect(isInAppBrowser("Mozilla/5.0 (Linux; Android 15; SM-S921N; wv) AppleWebKit/537.36")).toBe(true);
  expect(isInAppBrowser(`${iphone} Mobile/15E148 Instagram 380.0.0`)).toBe(true);

  expect(isInAppBrowser(`${android} Chrome/140.0.0.0 Mobile Safari/537.36`)).toBe(false);
  expect(isInAppBrowser(`${iphone} Version/18.5 Mobile/15E148 Safari/604.1`)).toBe(false);
});
