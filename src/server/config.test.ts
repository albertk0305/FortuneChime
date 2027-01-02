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

it("로그인은 서비스마다 두 값을 모두 적어야 켜지고, 비우면 꺼진다", () => {
  const keys = { KAKAO_REST_API_KEY: "key", KAKAO_CLIENT_SECRET: "secret" };
  expect(loadConfig({ ...env, KAKAO_REST_API_KEY: "", KAKAO_CLIENT_SECRET: "" }).kakao).toBeUndefined();
  expect(loadConfig({ ...env, ...keys }).kakao).toEqual({ clientId: "key", clientSecret: "secret" });
  expect(() => loadConfig({ ...env, KAKAO_REST_API_KEY: "key" })).toThrow("KAKAO_CLIENT_SECRET");
  expect(() => loadConfig({ COOKIE_SECURE: "false", ...keys })).toThrow("PUBLIC_ORIGIN");
  expect(loadConfig({ ...env, ...keys }).google).toBeUndefined();
  expect(() => loadConfig({ ...env, GOOGLE_CLIENT_ID: "id" })).toThrow("GOOGLE_CLIENT_SECRET");
});

it("카카오톡 공유는 JavaScript 키를 적어야 켜지고, 로그인과 따로 켤 수 있다", () => {
  expect(loadConfig({ ...env, KAKAO_JAVASCRIPT_KEY: "" }).kakaoJavascriptKey).toBeUndefined();
  const config = loadConfig({ ...env, KAKAO_JAVASCRIPT_KEY: " key " });
  expect(config.kakaoJavascriptKey).toBe("key");
  expect(config.kakao).toBeUndefined();
});
