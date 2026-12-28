import { expect, it } from "vitest";
import { loadConfig } from "./config.ts";

const env = { PUBLIC_ORIGIN: "https://fortunechime.com" };

it("전체 요청 제한은 비워 두면 끄고, 숫자를 적으면 켠다", () => {
  expect(loadConfig(env).maxRequestsPerSecond).toBeUndefined();
  expect(loadConfig({ ...env, MAX_REQUESTS_PER_SECOND: "" }).maxRequestsPerSecond).toBeUndefined();
  expect(loadConfig({ ...env, MAX_REQUESTS_PER_SECOND: "50" }).maxRequestsPerSecond).toBe(50);
  expect(() => loadConfig({ ...env, MAX_REQUESTS_PER_SECOND: "0" })).toThrow("MAX_REQUESTS_PER_SECOND");
});

it("HTTPS로 공개할 때는 공개 주소가 꼭 있어야 한다", () => {
  expect(() => loadConfig({})).toThrow("PUBLIC_ORIGIN");
  expect(loadConfig({ PUBLIC_ORIGIN: "https://fortunechime.com/" }).publicOrigin).toBe("https://fortunechime.com");
});
