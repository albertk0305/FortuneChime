import { describe, expect, it } from "vitest";
import type {
  ChoiceRequest,
  CollectionResponse,
  DrawResponse,
  ErrorResponse,
  KeepsResponse,
  StateResponse,
  TiedResponse,
} from "../shared/api.ts";
import { CATEGORIES, type Category, type Concept } from "../shared/fortune.ts";
import { createApp } from "./app.ts";
import { loadFortunes, loadLuckyItems } from "./content.ts";
import { migrate, openDb } from "./db.ts";

const ORIGIN = "https://fortune.test";
const kst = (text: string) => Date.parse(`${text}+09:00`);

function openTestDb() {
  const db = openDb(":memory:");
  migrate(db, "migrations");
  return db;
}

function setup({
  at = "2027-01-10T12:00:00",
  number = 7,
  maxRequestsPerSecond = undefined as number | undefined,
  publicOrigin = ORIGIN as string | undefined,
  kakaoJavascriptKey = undefined as string | undefined,
} = {}) {
  const clock = { now: kst(at) };
  const db = openTestDb();
  const app = createApp({
    config: {
      publicOrigin,
      cookieSecure: true,
      languages: ["ko"],
      newYear: { start: "2027-01-01", end: "2027-02-28" },
      maxRequestsPerSecond,
      kakaoJavascriptKey,
    },
    db,
    fortunes: loadFortunes("content/fortunes", ["ko"]),
    luckyItems: loadLuckyItems("content/lucky-items.json", ["ko"]),
    now: () => clock.now,
    pickNumber: () => number,
  });

  async function visitor() {
    const first = await app.request("/api/state");
    const cookie = first.headers.get("Set-Cookie")!.split(";")[0]!;
    return {
      state: async () =>
        (await (await app.request("/api/state", { headers: { Cookie: cookie } })).json()) as StateResponse,
      draw: (
        category: Category,
        requestId: string = crypto.randomUUID(),
        concept: Concept = "proverb",
      ) => post({ category, requestId, concept }, { Cookie: cookie }),
      choose: (id: string, body: ChoiceRequest) =>
        post(body, { Cookie: cookie }, `/api/draws/${id}/choice`),
      keeps: async () =>
        (await (await app.request("/api/keeps", { headers: { Cookie: cookie } })).json()) as KeepsResponse,
      collection: async () =>
        (await (
          await app.request("/api/collection", { headers: { Cookie: cookie } })
        ).json()) as CollectionResponse,
    };
  }

  const post = (body: unknown, headers: Record<string, string> = {}, path = "/api/draws") =>
    app.request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN, ...headers },
      body: JSON.stringify(body),
    });

  const tied = async () => (await (await app.request("/api/tied")).json()) as TiedResponse;

  const count = (table: string) =>
    (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

  return { app, clock, count, db, post, tied, visitor };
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
      luckyItem: { ko: expect.any(String), image: expect.stringMatching(/^lucky\//) },
      stats: { today: 0 },
      login: { providers: [], linked: [] },
    });
    expect(count("users")).toBe(0);
  });

  it("카카오톡 공유를 켰을 때만 공개용 키를 준다", async () => {
    const state = async (key?: string) =>
      (await (await setup({ kakaoJavascriptKey: key }).app.request("/api/state")).json()) as StateResponse;
    expect((await state("js-key")).kakaoJavascriptKey).toBe("js-key");
    expect(await state()).not.toHaveProperty("kakaoJavascriptKey");
  });

  it("이미 있는 쿠키는 바꾸지 않고 기간만 늘린다", async () => {
    const { app } = setup();
    const cookie = `__Host-fc_token=${"a".repeat(43)}`;
    const response = await app.request("/api/state", { headers: { Cookie: cookie } });
    expect(response.headers.get("Set-Cookie")).toContain(`${cookie};`);
  });
});

describe("행운 아이템", () => {
  it("뽑기 전부터 주고, 뽑은 뒤에도 자정까지 같다", async () => {
    const { clock, visitor } = setup({ at: "2027-01-10T23:59:59" });
    const me = await visitor();
    const { luckyItem } = await me.state();
    expect((await me.state()).luckyItem).toEqual(luckyItem);
    await me.draw("love");
    expect((await me.state()).luckyItem).toEqual(luckyItem);

    clock.now += 1000;
    expect((await me.state()).luckyItem).not.toEqual(luckyItem);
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
      text: {
        ko: { summary: expect.any(String), detail: expect.any(String) },
      },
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

describe("POST /api/draws/{id}/choice", () => {
  type Visitor = Awaited<ReturnType<ReturnType<typeof setup>["visitor"]>>;
  const DAY_MS = 24 * 60 * 60 * 1000;

  /** 하루에 하나씩 뽑아 보관함을 채운다. */
  async function fillKeeps(me: Visitor, clock: { now: number }, count = 10) {
    const ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const { id } = await drawOf(await me.draw("love"));
      const response = await me.choose(id, { choice: "keep" });
      expect(await response.json()).toEqual({ choice: "keep", slot: i + 1 });
      ids.push(id);
      clock.now += DAY_MS;
    }
    return ids;
  }

  it("하나만 고를 수 있고, 같은 선택을 다시 보내면 성공으로 답한다", async () => {
    const { visitor } = setup();
    const me = await visitor();
    const { id } = await drawOf(await me.draw("love"));

    expect(await (await me.choose(id, { choice: "keep" })).json()).toEqual({ choice: "keep", slot: 1 });
    expect(await (await me.choose(id, { choice: "keep" })).json()).toEqual({ choice: "keep", slot: 1 });
    for (const choice of ["tie", "close"] as const) {
      expect(await codeOf(await me.choose(id, { choice }))).toBe("ALREADY_CHOSEN");
    }
    expect((await me.keeps()).items).toHaveLength(1);
  });

  it("다른 사람의 운세나 없는 운세는 고를 수 없다", async () => {
    const { tied, visitor } = setup();
    const [me, other] = [await visitor(), await visitor()];
    const { id } = await drawOf(await other.draw("love"));
    await me.draw("love");

    expect(await codeOf(await me.choose(id, { choice: "tie" }))).toBe("DRAW_NOT_FOUND");
    expect(await codeOf(await me.choose("none", { choice: "tie" }))).toBe("DRAW_NOT_FOUND");
    expect((await tied()).items).toEqual([]);
  });

  it("보관함이 가득 차면 고른 칸만 바꾼다", async () => {
    const { clock, count, visitor } = setup();
    const me = await visitor();
    const ids = await fillKeeps(me, clock);
    const { id } = await drawOf(await me.draw("love"));

    expect(await codeOf(await me.choose(id, { choice: "keep" }))).toBe("KEEP_FULL");
    expect(await codeOf(await me.choose(id, { choice: "keep", replaceDrawId: "none" }))).toBe("KEEP_CHANGED");
    const replaced = await me.choose(id, { choice: "keep", replaceDrawId: ids[3] });
    expect(await replaced.json()).toEqual({ choice: "keep", slot: 4 });

    const expected = ids.with(3, id);
    expect((await me.keeps()).items.map((item) => item.draw.id)).toEqual(expected);
    expect(count("draws")).toBe(11);
  });

  it("보관함이 가득 차서 못 넣은 운세는 묶을 수 있다", async () => {
    const { clock, tied, visitor } = setup();
    const me = await visitor();
    await fillKeeps(me, clock);
    const { id } = await drawOf(await me.draw("love"));
    await me.choose(id, { choice: "keep" });
    expect((await me.choose(id, { choice: "tie" })).status).toBe(200);
    expect((await tied()).items.map((item) => item.id)).toEqual([id]);
  });

  it("빈칸이 있으면 뺄 운세를 보내도 빼지 않는다", async () => {
    const { clock, visitor } = setup();
    const me = await visitor();
    const [first] = await fillKeeps(me, clock, 1);
    const { id } = await drawOf(await me.draw("love"));
    await me.choose(id, { choice: "keep", replaceDrawId: first });
    expect((await me.keeps()).items.map((item) => item.draw.id)).toEqual([first, id]);
  });

  it("보관함은 본인 것만 보인다", async () => {
    const { clock, visitor } = setup();
    await fillKeeps(await visitor(), clock, 2);
    expect(await (await visitor()).keeps()).toEqual({ max: 10, items: [] });
  });
});

describe("GET /api/tied", () => {
  it("최신 20개와 최근 7일의 수를 주고 묶은 사람의 정보는 주지 않는다", async () => {
    const { clock, tied, visitor } = setup();
    const start = clock.now;
    const ids: string[] = [];
    for (let i = 0; i < 25; i++) {
      const me = await visitor();
      const { id } = await drawOf(await me.draw("love"));
      await me.choose(id, { choice: "tie" });
      ids.unshift(id);
      clock.now += 1000;
    }

    const { items, weeklyCount } = await tied();
    expect(items.map((item) => item.id)).toEqual(ids.slice(0, 20));
    expect(Object.keys(items[0]!).sort()).toEqual(["category", "grade", "id", "text"]);
    expect(weeklyCount).toBe(25);

    // 첫 운세를 묶은 지 정확히 7일이 되면 하나가 빠진다. 목록은 그대로다.
    clock.now = start + 7 * 24 * 60 * 60 * 1000;
    expect(await tied()).toEqual({ items, weeklyCount: 24 });
  });

  it("보관하거나 닫은 운세는 나오지 않는다", async () => {
    const { tied, visitor } = setup();
    const me = await visitor();
    await me.choose((await drawOf(await me.draw("love"))).id, { choice: "keep" });
    await me.choose((await drawOf(await me.draw("work"))).id, { choice: "close" });
    await me.draw("money");
    expect(await tied()).toEqual({ items: [], weeklyCount: 0 });
  });
});

describe("통계", () => {
  it("오늘 뽑힌 수를 세고 다시 보낸 요청은 세지 않는다", async () => {
    const { clock, visitor } = setup({ at: "2027-01-10T23:59:59" });
    const [me, other] = [await visitor(), await visitor()];
    const requestId = crypto.randomUUID();
    await me.draw("love");
    expect((await me.state()).stats.today).toBe(1);
    await me.draw("work", requestId);
    await me.draw("work", requestId);
    await me.draw("work");
    await other.draw("love");
    expect((await me.state()).stats.today).toBe(3);

    clock.now += 1000;
    expect((await me.state()).stats.today).toBe(0);
    await me.draw("love");
    expect((await other.state()).stats.today).toBe(1);
  });

  it("지난주에 가장 많이 뽑힌 종류를 주 단위로 알려준다", async () => {
    const { clock, visitor } = setup({ at: "2027-01-10T12:00:00" }); // 일요일
    const [me, other] = [await visitor(), await visitor()];
    await me.draw("general");
    await me.draw("money");
    await other.draw("money");
    expect((await me.state()).stats.lastWeekTopCategory).toBeUndefined();

    clock.now = kst("2027-01-11T00:00:00");
    expect((await me.state()).stats.lastWeekTopCategory).toBe("money");
    clock.now = kst("2027-01-18T00:00:00");
    expect((await me.state()).stats.lastWeekTopCategory).toBeUndefined();
  });
});

describe("문구 콘셉트", () => {
  it("뽑을 때 고른 콘셉트의 문구가 어디서나 그대로 나온다", async () => {
    const { tied, visitor } = setup();
    const me = await visitor();
    const kept = await drawOf(await me.draw("love", undefined, "flower"));
    expect(kept.text.ko).toMatchObject({ summary: "등나무꽃", meaning: expect.any(String) });
    await me.choose(kept.id, { choice: "keep" });

    const requestId = crypto.randomUUID();
    const knot = await drawOf(await me.draw("work", requestId, "flower"));
    // 다시 보낸 요청이 다른 콘셉트여도 처음 뽑은 것을 돌려준다.
    expect(await drawOf(await me.draw("work", requestId, "proverb"))).toEqual(knot);
    await me.choose(knot.id, { choice: "tie" });

    // 그 뒤에 콘셉트를 바꿔 뽑아도 앞의 운세는 바뀌지 않는다.
    const next = await drawOf(await me.draw("money", undefined, "proverb"));
    expect(next.text.ko).not.toHaveProperty("meaning");
    expect((await me.keeps()).items[0]!.draw.text).toEqual(kept.text);
    expect((await tied()).items[0]!.text).toEqual(knot.text);
  });

  it("차 콘셉트로 뽑아 보관하면 차 이름과 그림이 그대로 나온다", async () => {
    const { visitor } = setup();
    const me = await visitor();
    const tea = await drawOf(await me.draw("love", undefined, "tea"));
    expect(tea.text.ko).toMatchObject({ image: expect.stringMatching(/^teas\//) });
    await me.choose(tea.id, { choice: "keep" });
    expect((await me.keeps()).items[0]!.draw.text).toEqual(tea.text);
  });

  it("콘셉트를 보내지 않으면 속담과 격언으로 뽑고, 모르는 콘셉트는 거절한다", async () => {
    const { app, post } = setup();
    const cookie = (await app.request("/api/state")).headers.get("Set-Cookie")!.split(";")[0]!;
    const send = (body: object) =>
      post({ requestId: crypto.randomUUID(), ...body }, { Cookie: cookie });
    expect((await drawOf(await send({ category: "love" }))).text.ko).not.toHaveProperty("meaning");
    expect((await send({ category: "work", concept: "star" })).status).toBe(400);
  });
});

describe("GET /api/collection", () => {
  it("두 콘셉트로 뽑은 번호는 한 칸에 세고 두 문구를 모두 준다", async () => {
    const { clock, visitor } = setup({ at: "2027-01-10T12:00:00" });
    const me = await visitor();
    const proverb = (await drawOf(await me.draw("love"))).text.ko!;
    clock.now = kst("2027-01-11T12:00:00");
    const flower = (await drawOf(await me.draw("love", undefined, "flower"))).text.ko!;

    expect((await me.collection()).items).toMatchObject([
      {
        summary: {
          proverb: { ko: proverb.summary },
          flower: { ko: `${flower.summary}, ${flower.meaning}` },
        },
        counts: { "2027-01": 2 },
      },
    ]);
  });

  it("내가 뽑은 운세만 달마다 센다", async () => {
    const { clock, visitor } = setup({ at: "2027-01-31T12:00:00" });
    const [me, other] = [await visitor(), await visitor()];
    expect((await me.collection()).items).toEqual([]);

    const draw = await drawOf(await me.draw("love"));
    await me.choose(draw.id, { choice: "close" });
    clock.now = kst("2027-02-01T12:00:00");
    await me.draw("love");
    clock.now = kst("2027-02-02T12:00:00");
    await me.draw("love");
    await other.draw("work");

    expect((await me.collection()).items).toEqual([
      {
        category: "love",
        number: 7,
        grade: draw.grade,
        summary: { proverb: { ko: draw.text.ko!.summary } },
        counts: { "2027-01": 1, "2027-02": 2 },
      },
    ]);
  });
});

describe("요청 제한", () => {
  it("한 사람이 1분에 60번을 넘기면 거절하고, 다음 1분에 풀린다", async () => {
    const { app, clock } = setup();
    const headers = { Cookie: `__Host-fc_token=${"a".repeat(43)}` };
    for (let i = 0; i < 60; i++) {
      expect((await app.request("/api/tied", { headers })).status).toBe(200);
    }
    clock.now += 15_000;
    const rejected = await app.request("/api/tied", { headers });
    expect(rejected.status).toBe(429);
    expect(rejected.headers.get("Retry-After")).toBe("45");
    expect(await codeOf(rejected)).toBe("RATE_LIMITED");
    expect((await app.request("/api/tied")).status).toBe(200);

    clock.now += 45_000;
    expect((await app.request("/api/tied", { headers })).status).toBe(200);
  });

  it("IP 하나에서 1분에 120번 넘게 뽑으면 거절한다", async () => {
    const { count, post } = setup();
    const draw = (visitor: number, ip: string) =>
      post(
        { category: "love", requestId: crypto.randomUUID() },
        { Cookie: `__Host-fc_token=${String(visitor).padStart(43, "0")}`, "CF-Connecting-IP": ip },
      );
    for (let i = 0; i < 120; i++) expect((await draw(i, "192.0.2.1")).status).toBe(201);
    expect((await draw(120, "192.0.2.1")).status).toBe(429);
    expect((await draw(120, "192.0.2.2")).status).toBe(201);
    expect(count("draws")).toBe(121);
  });

  it("서버 전체 한도를 넘으면 503을 주지만 상태 확인에는 답한다", async () => {
    const { app } = setup({ maxRequestsPerSecond: 2 });
    const statuses = [];
    for (let i = 0; i < 3; i++) statuses.push((await app.request("/api/tied")).status);
    expect(statuses).toEqual([200, 200, 503]);
    expect((await app.request("/api/health")).status).toBe(200);
  });
});

describe("공개 주소를 정하지 않은 시험 환경", () => {
  it("접속한 주소에서 보낸 요청만 받는다", async () => {
    // 매개변수 기본값은 undefined를 막으므로 빈 값으로 넘긴다.
    const { post } = setup({ publicOrigin: "" });
    const send = (Origin: string) =>
      post(
        { category: "love", requestId: crypto.randomUUID() },
        { Cookie: `__Host-fc_token=${"a".repeat(43)}`, Host: "trial.test", Origin },
      );
    expect(await codeOf(await send("https://other.test"))).toBe("BAD_ORIGIN");
    expect(await codeOf(await send("null"))).toBe("BAD_ORIGIN");
    expect((await send("https://trial.test")).status).toBe(201);
  });
});

describe("번호 뽑기", () => {
  it("1부터 20까지만, 모두 나온다", async () => {
    const db = openTestDb();
    const app = createApp({
      config: {
        publicOrigin: ORIGIN,
        cookieSecure: true,
        languages: ["ko"],
        newYear: { start: "2027-01-01", end: "2027-02-28" },
      },
      db,
      fortunes: loadFortunes("content/fortunes", ["ko"]),
    luckyItems: loadLuckyItems("content/lucky-items.json", ["ko"]),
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
