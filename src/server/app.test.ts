import { describe, expect, it } from "vitest";
import type { DrawResponse, ErrorResponse, StateResponse } from "../shared/api.ts";
import { CATEGORIES, type Category } from "../shared/fortune.ts";
import { createApp } from "./app.ts";
import { loadFortunes } from "./content.ts";
import { openDb } from "./db.ts";

const ORIGIN = "https://fortune.test";
const kst = (text: string) => Date.parse(`${text}+09:00`);

function setup({ at = "2027-01-10T12:00:00", number = 7 } = {}) {
  const clock = { now: kst(at) };
  const db = openDb(":memory:", "migrations");
  const app = createApp({
    config: {
      publicOrigin: ORIGIN,
      cookieSecure: true,
      languages: ["ko"],
      newYear: { start: "2027-01-01", end: "2027-02-28" },
    },
    db,
    fortunes: loadFortunes("content/fortunes", ["ko"]),
    now: () => clock.now,
    pickNumber: () => number,
  });

  async function visitor() {
    const first = await app.request("/api/state");
    const cookie = first.headers.get("Set-Cookie")!.split(";")[0]!;
    return {
      state: async () =>
        (await (await app.request("/api/state", { headers: { Cookie: cookie } })).json()) as StateResponse,
      draw: (category: Category, requestId: string = crypto.randomUUID()) =>
        post({ category, requestId }, { Cookie: cookie }),
    };
  }

  const post = (body: unknown, headers: Record<string, string> = {}) =>
    app.request("/api/draws", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN, ...headers },
      body: JSON.stringify(body),
    });

  const count = (table: string) =>
    (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

  return { app, clock, count, db, post, visitor };
}

const drawOf = async (response: Response) => ((await response.json()) as DrawResponse).draw;
const codeOf = async (response: Response) => ((await response.json()) as ErrorResponse).error.code;

describe("GET /api/state", () => {
  it("쿠키를 주지만 DB에는 아무것도 남기지 않는다", async () => {
    const { app, count } = setup();
    const response = await app.request("/api/state");

    const cookie = response.headers.get("Set-Cookie")!;
    expect(cookie).toMatch(/^__Host-fc_token=[\w-]{43};/);
    for (const part of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/", "Max-Age=34560000"]) {
      expect(cookie).toContain(part);
    }
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      today: "2027-01-10",
      nextResetAt: kst("2027-01-11T00:00:00"),
      drawnToday: [],
      languages: ["ko"],
    });
    expect(count("users")).toBe(0);
  });

  it("이미 있는 쿠키는 바꾸지 않고 기간만 늘린다", async () => {
    const { app } = setup();
    const cookie = `__Host-fc_token=${"a".repeat(43)}`;
    const response = await app.request("/api/state", { headers: { Cookie: cookie } });
    expect(response.headers.get("Set-Cookie")).toContain(`${cookie};`);
  });
});

describe("POST /api/draws", () => {
  it("뽑은 결과를 주고 오늘 뽑은 종류에 넣는다", async () => {
    const { visitor } = setup();
    const me = await visitor();
    const response = await me.draw("love");

    expect(response.status).toBe(201);
    expect(await drawOf(response)).toMatchObject({
      category: "love",
      number: 7,
      drawDate: "2027-01-10",
      text: { ko: { summary: expect.any(String), detail: expect.any(String) } },
    });
    expect((await me.state()).drawnToday).toEqual(["love"]);
  });

  it("같은 종류를 동시에 뽑아도 한 번만 기록한다", async () => {
    const { count, visitor } = setup();
    const me = await visitor();
    const responses = await Promise.all([me.draw("love"), me.draw("love")]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(count("draws")).toBe(1);
    expect(count("users")).toBe(1);
  });

  it("6종류를 각각 한 번씩 뽑을 수 있다", async () => {
    const { visitor } = setup();
    const me = await visitor();
    for (const category of CATEGORIES) expect((await me.draw(category)).status).toBe(201);
    expect(await codeOf(await me.draw("general"))).toBe("ALREADY_DRAWN");
  });

  it("다른 사람의 뽑기에는 영향을 받지 않는다", async () => {
    const { visitor } = setup();
    const [me, other] = [await visitor(), await visitor()];
    await other.draw("love");
    expect((await me.draw("love")).status).toBe(201);
  });

  it("한국 시간 자정에 다시 뽑을 수 있다", async () => {
    const { clock, visitor } = setup({ at: "2027-01-10T23:59:59" });
    const me = await visitor();
    expect((await me.draw("love")).status).toBe(201);
    expect((await me.draw("love")).status).toBe(409);

    clock.now = kst("2027-01-11T00:00:00");
    expect((await me.state()).drawnToday).toEqual([]);
    expect((await me.draw("love")).status).toBe(201);
  });

  it("같은 요청 ID로 다시 보내면 자정이 지났어도 처음 결과를 준다", async () => {
    const { clock, count, visitor } = setup({ at: "2027-01-10T23:59:59" });
    const me = await visitor();
    const requestId = crypto.randomUUID();
    const first = await drawOf(await me.draw("love", requestId));

    clock.now = kst("2027-01-11T00:00:05");
    const retry = await me.draw("love", requestId);
    expect(retry.status).toBe(200);
    expect(await drawOf(retry)).toEqual(first);
    expect(count("draws")).toBe(1);
  });

  it("새해 첫 운세는 기간 안에서 종류별로 처음 한 번만 표시한다", async () => {
    const { clock, visitor } = setup({ at: "2026-12-31T23:59:59" });
    const me = await visitor();
    const newYearAt = async (at: string, category: Category) => {
      clock.now = kst(at);
      return (await drawOf(await me.draw(category))).newYear;
    };

    expect(await newYearAt("2026-12-31T23:59:59", "love")).toBe(false);
    expect(await newYearAt("2027-01-01T00:00:00", "love")).toBe(true);
    expect(await newYearAt("2027-01-02T00:00:00", "love")).toBe(false);
    expect(await newYearAt("2027-02-28T23:59:59", "work")).toBe(true);
    expect(await newYearAt("2027-03-01T00:00:00", "money")).toBe(false);
  });

  it("DB에는 쿠키의 토큰을 그대로 저장하지 않는다", async () => {
    const { db, visitor } = setup();
    await (await visitor()).draw("love");
    const row = db.prepare("SELECT token_hash FROM browsers").get() as { token_hash: Buffer };
    expect(row.token_hash).toHaveLength(32);
  });

  it("잘못된 요청을 거절한다", async () => {
    const { app, count, post, visitor } = setup();
    const valid = { category: "love", requestId: crypto.randomUUID() };
    const Cookie = `__Host-fc_token=${"a".repeat(43)}`;

    expect(await codeOf(await post(valid))).toBe("NO_TOKEN");
    expect(await codeOf(await post(valid, { Cookie: "__Host-fc_token=short" }))).toBe("NO_TOKEN");
    expect(await codeOf(await post(valid, { Cookie, Origin: "https://other.test" }))).toBe("BAD_ORIGIN");
    expect(await codeOf(await post(valid, { Cookie, "Content-Type": "text/plain" }))).toBe("INVALID_REQUEST");
    expect(await codeOf(await post({ ...valid, category: "luck" }, { Cookie }))).toBe("INVALID_REQUEST");
    expect(await codeOf(await post({ ...valid, requestId: "1" }, { Cookie }))).toBe("INVALID_REQUEST");
    expect(await codeOf(await post({ ...valid, pad: "x".repeat(5000) }, { Cookie }))).toBe("INVALID_REQUEST");
    expect((await app.request("/api/none")).status).toBe(404);
    expect((await (await visitor()).state()).drawnToday).toEqual([]);
    expect(count("draws")).toBe(0);
  });
});

describe("번호 뽑기", () => {
  it("1부터 20까지만, 모두 나온다", async () => {
    const db = openDb(":memory:", "migrations");
    const app = createApp({
      config: {
        publicOrigin: ORIGIN,
        cookieSecure: true,
        languages: ["ko"],
        newYear: { start: "2027-01-01", end: "2027-02-28" },
      },
      db,
      fortunes: loadFortunes("content/fortunes", ["ko"]),
    });
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const response = await app.request("/api/draws", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: ORIGIN,
          Cookie: `__Host-fc_token=${String(i).padStart(43, "0")}`,
        },
        body: JSON.stringify({ category: "love", requestId: crypto.randomUUID() }),
      });
      seen.add((await drawOf(response)).number);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });
});
