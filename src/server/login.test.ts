import { describe, expect, it } from "vitest";
import type {
  CollectionResponse,
  DrawResponse,
  KeepsResponse,
  LoginProvider,
  StateResponse,
} from "../shared/api.ts";
import type { Category } from "../shared/fortune.ts";
import { createAccountStore } from "./accounts.ts";
import { createApp } from "./app.ts";
import { loadFortunes, loadLuckyItems } from "./content.ts";
import { migrate, openDb } from "./db.ts";
import { createGoogle, createKakao, type LoginService } from "./login-services.ts";

const ORIGIN = "https://fortune.test";
const DAY_MS = 24 * 60 * 60 * 1000;

function setup({ enabled = true } = {}) {
  const clock = { now: Date.parse("2027-01-10T12:00:00+09:00") };
  const db = openDb(":memory:");
  migrate(db, "migrations");
  const unlinked: string[] = [];
  const failing = { unlink: false };
  // 코드를 그대로 회원번호로 돌려주는 가짜 로그인 서비스
  const fake = (name: LoginProvider): LoginService => ({
    authorizeUrl: (state) => `https://${name}.test/?state=${state}`,
    signIn: async (code) => {
      if (code === "bad") throw new Error("나쁜 코드");
      return { id: code, accessToken: `${name}-${code}` };
    },
    unlink: async (accessToken) => {
      if (failing.unlink) throw new Error("연결 끊기 실패");
      unlinked.push(accessToken);
    },
  });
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
    logins: enabled ? { kakao: fake("kakao"), google: fake("google") } : {},
    now: () => clock.now,
    pickNumber: () => 7,
  });

  /** 쿠키를 기억하는 브라우저 */
  function browser() {
    const jar = new Map<string, string>();
    async function send(path: string, body?: unknown, origin = ORIGIN) {
      const response = await app.request(path, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          Cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; "),
          ...(body === undefined ? {} : { "Content-Type": "application/json", Origin: origin }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      for (const line of response.headers.getSetCookie()) {
        const [, name, value] = /^([^=]+)=([^;]*)/.exec(line)!;
        if (/Max-Age=0/.test(line)) jar.delete(name!);
        else jar.set(name!, value!);
      }
      return response;
    }
    const json = async <T>(path: string) => (await (await send(path)).json()) as T;
    async function start(
      body: unknown = { action: "login", over14: true },
      provider: LoginProvider = "kakao",
    ) {
      const response = await send(`/api/auth/${provider}/start`, body);
      const { url } = (await response.json()) as { url: string };
      return new URL(url).searchParams.get("state")!;
    }
    const back = async (query: string, provider: LoginProvider = "kakao") =>
      (await send(`/api/auth/${provider}/callback?${query}`)).headers.get("Location");
    return {
      jar,
      send,
      start,
      back,
      state: () => json<StateResponse>("/api/state"),
      keeps: () => json<KeepsResponse>("/api/keeps"),
      collection: () => json<CollectionResponse>("/api/collection"),
      async draw(category: Category, choice?: "keep" | "tie") {
        const response = await send("/api/draws", {
          category,
          requestId: crypto.randomUUID(),
          concept: "proverb",
        });
        const { draw } = (await response.json()) as DrawResponse;
        if (choice) await send(`/api/draws/${draw.id}/choice`, { choice });
        return draw;
      },
      logIn: async (id: string, provider: LoginProvider = "kakao") =>
        back(`code=${id}&state=${await start(undefined, provider)}`, provider),
      link: async (id: string, provider: LoginProvider) =>
        back(`code=${id}&state=${await start({ action: "link" }, provider)}`, provider),
      withdraw: async (id: string) => back(`code=${id}&state=${await start({ action: "withdraw" })}`),
    };
  }

  async function visitor() {
    const me = browser();
    await me.state();
    return me;
  }
  const count = (table: string) =>
    (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
  return { app, clock, count, db, failing, unlinked, visitor };
}

describe("카카오 로그인", () => {
  it("처음 로그인하면 비회원 기록과 행운 아이템이 이어지고 토큰이 바뀐다", async () => {
    const { visitor, count } = setup();
    const me = await visitor();
    const kept = await me.draw("love", "keep");
    const before = await me.state();
    const oldToken = me.jar.get("__Host-fc_token");

    expect(await me.logIn("100")).toBe("/?login=done");
    expect(me.jar.get("__Host-fc_token")).not.toBe(oldToken);
    expect(me.jar.has("__Host-fc_login")).toBe(false);
    const after = await me.state();
    expect(after.login).toEqual({ providers: ["kakao", "google"], linked: ["kakao"] });
    expect(after.drawnToday).toEqual(["love"]);
    expect(after.luckyItem).toEqual(before.luckyItem);
    expect((await me.keeps()).items[0]!.draw.id).toBe(kept.id);
    expect([count("users"), count("browsers"), count("logins")]).toEqual([1, 1, 1]);
  });

  it("다른 기기에서 로그인하면 기록을 합치고, 겹치면 계정 기록을 남긴다", async () => {
    const { visitor, clock, count, db } = setup();
    const phone = await visitor();
    const love = await phone.draw("love", "keep");
    await phone.logIn("100");

    const pc = await visitor();
    await pc.draw("love", "keep");
    const work = await pc.draw("work", "keep");
    expect(await pc.logIn("100")).toBe("/?login=done");

    for (const device of [phone, pc]) {
      expect((await device.keeps()).items.map((item) => [item.slot, item.draw.id])).toEqual([
        [1, love.id],
        [2, work.id],
      ]);
    }
    expect((await pc.state()).stats.today).toBe(2);
    expect([count("users"), count("browsers"), count("draws")]).toEqual([1, 2, 2]);
    expect(db.pragma("foreign_key_check")).toEqual([]);

    clock.now += DAY_MS;
    expect((await phone.state()).luckyItem).toEqual((await pc.state()).luckyItem);
  });

  it("비회원, 로그인, 로그아웃을 오가도 행운 아이템은 자정까지 같다", async () => {
    const { visitor, clock } = setup();
    const phone = await visitor();
    await phone.logIn("100");
    // 우연히 같은 아이템이 나온 것이 아니도록, 계정의 것과 다른 브라우저로 확인한다.
    const accountItem = (await phone.state()).luckyItem;
    let pc = await visitor();
    while ((await pc.state()).luckyItem.image === accountItem.image) pc = await visitor();

    const { luckyItem } = await pc.state();
    for (let i = 0; i < 2; i++) {
      await pc.logIn("100");
      expect((await pc.state()).luckyItem).toEqual(luckyItem);
      await pc.send("/api/auth/logout", {});
      expect((await pc.state()).luckyItem).toEqual(luckyItem);
    }

    // 다음 날부터는 로그인한 기기끼리 같다.
    clock.now += DAY_MS;
    await pc.logIn("100");
    expect((await pc.state()).luckyItem).toEqual((await phone.state()).luckyItem);
  });

  it("행운 아이템 쿠키의 값이 목록에 없으면 새로 고른다", async () => {
    const { visitor } = setup();
    const me = await visitor();
    me.jar.set("__Host-fc_lucky", "2027-01-10:lucky/unknown");
    expect((await me.state()).luckyItem.image).toMatch(/^lucky\/(?!unknown)/);
  });

  it("보관함이 넘치면 도감에만 남고, 새해 첫 운세는 종류마다 하나만 남는다", async () => {
    const { visitor, clock, db } = setup();
    const phone = await visitor();
    await phone.logIn("100");
    for (const category of ["general", "love", "work", "money", "health", "study"] as const) {
      await phone.draw(category, "keep");
    }
    clock.now += DAY_MS;
    for (const category of ["general", "love", "work"] as const) await phone.draw(category, "keep");

    clock.now += DAY_MS;
    const pc = await visitor();
    const first = await pc.draw("general", "keep");
    await pc.draw("love", "keep");
    await pc.logIn("100");

    const { items } = await pc.keeps();
    expect(items).toHaveLength(10);
    expect(items[9]!.draw.id).toBe(first.id);
    const collected = (await pc.collection()).items.flatMap((item) => Object.values(item.counts));
    expect(collected.reduce((sum, n) => sum + n, 0)).toBe(11);
    expect(
      db.prepare("SELECT count(*) AS n FROM draws WHERE new_year IS NOT NULL").get(),
    ).toEqual({ n: 6 });
  });

  it("다른 계정으로 로그인해도 앞 계정의 기록은 옮기지 않는다", async () => {
    const { visitor } = setup();
    const me = await visitor();
    await me.draw("love", "keep");
    await me.logIn("100");
    await me.logIn("200");
    expect((await me.keeps()).items).toEqual([]);
    await me.logIn("100");
    expect((await me.keeps()).items).toHaveLength(1);
  });

  it("시작한 브라우저가 아니거나 값이 다르면 로그인하지 않는다", async () => {
    const { visitor, count } = setup();
    const attacker = await visitor();
    const state = await attacker.start();
    const victim = await visitor();
    expect(await victim.back(`code=100&state=${state}`)).toBe("/?login=expired");
    await victim.start();
    expect(await victim.back(`code=100&state=${state}`)).toBe("/?login=expired");
    // 한 번 틀리면 처음부터 다시 해야 한다.
    expect(await victim.back("code=100")).toBe("/?login=expired");
    expect(count("logins")).toBe(0);
  });

  it("취소하거나 카카오가 실패하면 알려주고 비회원으로 남는다", async () => {
    const { visitor, count } = setup();
    const me = await visitor();
    expect(await me.back(`error=access_denied&state=${await me.start()}`)).toBe("/?login=canceled");
    expect(await me.logIn("bad")).toBe("/?login=failed");
    expect((await me.state()).login.linked).toEqual([]);
    expect(count("logins")).toBe(0);
  });

  it("만 14세 이상을 확인하지 않거나 다른 사이트에서 보내면 시작하지 않는다", async () => {
    const me = await setup().visitor();
    const path = "/api/auth/kakao/start";
    expect((await me.send(path, { action: "login" })).status).toBe(400);
    expect((await me.send(path, { action: "login", over14: false })).status).toBe(400);
    const other = await me.send(path, { action: "login", over14: true }, "https://evil.test");
    expect(other.status).toBe(403);
  });

  it("키가 없으면 로그인을 보여주지 않는다", async () => {
    const me = await setup({ enabled: false }).visitor();
    expect((await me.state()).login).toEqual({ providers: [], linked: [] });
    expect((await me.send("/api/auth/kakao/start", { action: "login", over14: true })).status).toBe(404);
  });
});

describe("카카오와 구글 함께 쓰기", () => {
  it("연결하면 어느 쪽으로 로그인해도 같은 기록이 보인다", async () => {
    const { visitor, clock } = setup();
    const phone = await visitor();
    const kept = await phone.draw("love", "keep");
    await phone.logIn("100");
    expect(await phone.link("g1", "google")).toBe("/?login=linked");
    expect((await phone.state()).login.linked).toEqual(["kakao", "google"]);

    const pc = await visitor();
    expect(await pc.logIn("g1", "google")).toBe("/?login=done");
    expect((await pc.keeps()).items[0]!.draw.id).toBe(kept.id);
    clock.now += DAY_MS;
    expect((await pc.state()).luckyItem).toEqual((await phone.state()).luckyItem);
  });

  it("번호가 같아도 서비스가 다르면 다른 계정이다", async () => {
    const { visitor, count } = setup();
    const [one, two] = [await visitor(), await visitor()];
    await one.draw("love", "keep");
    await one.logIn("100");
    await two.logIn("100", "google");
    expect((await two.keeps()).items).toEqual([]);
    expect(count("users")).toBe(2);
  });

  it("이미 따로 쓰는 계정과, 비회원 상태에서는 연결하지 않는다", async () => {
    const { visitor, count } = setup();
    const other = await visitor();
    await other.logIn("g1", "google");
    const me = await visitor();
    expect(await me.link("g2", "google")).toBe("/?login=taken");
    await me.logIn("100");
    expect(await me.link("g1", "google")).toBe("/?login=taken");
    expect(await me.link("200", "kakao")).toBe("/?login=taken");
    expect(count("logins")).toBe(2);
  });

  it("다른 서비스에서 시작한 값으로는 돌아올 수 없다", async () => {
    const me = await setup().visitor();
    expect(await me.back(`code=100&state=${await me.start()}`, "google")).toBe("/?login=expired");
  });

  it("탈퇴하면 두 연결을 차례로 끊고, 중간에 그만두면 기록이 남는다", async () => {
    const { visitor, count, unlinked } = setup();
    const me = await visitor();
    await me.draw("love", "keep");
    await me.logIn("100");
    await me.link("g1", "google");

    const next = new URL((await me.withdraw("100"))!);
    expect(next.host).toBe("google.test");
    expect(count("draws")).toBe(1);
    expect(await me.back(`error=access_denied&state=${next.searchParams.get("state")}`, "google")).toBe(
      "/?login=unfinished",
    );
    expect((await me.state()).login.linked).toEqual(["google"]);

    const state = await me.start({ action: "withdraw" }, "google");
    expect(await me.back(`code=g1&state=${state}`, "google")).toBe("/?login=withdrawn");
    expect(unlinked).toEqual(["kakao-100", "google-g1"]);
    for (const table of ["users", "logins", "draws", "keeps"]) expect(count(table)).toBe(0);
  });
});

describe("로그아웃과 탈퇴", () => {
  it("로그아웃하면 이 브라우저에서만 기록이 보이지 않는다", async () => {
    const { visitor } = setup();
    const [phone, pc] = [await visitor(), await visitor()];
    await phone.draw("love", "keep");
    await phone.logIn("100");
    await pc.logIn("100");
    const oldToken = phone.jar.get("__Host-fc_token")!;
    await phone.send("/api/auth/logout", {});
    expect((await phone.keeps()).items).toEqual([]);
    phone.jar.set("__Host-fc_token", oldToken);
    expect((await phone.keeps()).items).toEqual([]);
    expect((await pc.keeps()).items).toHaveLength(1);
  });

  it("비회원이 로그아웃을 보내도 기록을 잃지 않는다", async () => {
    const me = await setup().visitor();
    await me.draw("love", "keep");
    await me.send("/api/auth/logout", {});
    expect((await me.keeps()).items).toHaveLength(1);
  });

  it("탈퇴하면 연결을 끊고 모든 기록을 지운다", async () => {
    const { visitor, count, unlinked } = setup();
    const me = await visitor();
    await me.draw("love", "keep");
    await me.draw("work", "tie");
    await me.logIn("100");
    expect(await me.withdraw("100")).toBe("/?login=withdrawn");
    expect(unlinked).toEqual(["kakao-100"]);
    for (const table of ["users", "browsers", "logins", "draws", "keeps"]) expect(count(table)).toBe(0);
    expect((await me.state()).stats.today).toBe(0);
  });

  it("다른 카카오계정이거나 연결을 끊지 못하면 지우지 않는다", async () => {
    const { visitor, count, failing, unlinked } = setup();
    const me = await visitor();
    await me.draw("love");
    await me.logIn("100");
    expect(await me.withdraw("200")).toBe("/?login=mismatch");
    expect(unlinked).toEqual([]);
    failing.unlink = true;
    expect(await me.withdraw("100")).toBe("/?login=unfinished");
    expect([count("logins"), count("draws")]).toEqual([1, 1]);
  });
});

it("400일 동안 오지 않은 비회원만 지운다", async () => {
  const { visitor, clock, count, db } = setup();
  const [gone, member, returning] = [await visitor(), await visitor(), await visitor()];
  await gone.draw("love", "keep");
  await member.draw("love", "keep");
  await member.logIn("100");
  await returning.draw("love", "keep");
  clock.now += 200 * DAY_MS;
  await returning.state();
  clock.now += 201 * DAY_MS;
  expect(createAccountStore(db).removeOldGuests(clock.now)).toBe(1);
  expect(count("draws")).toBe(2);
  expect((await gone.keeps()).items).toEqual([]);
  expect((await returning.keeps()).items).toHaveLength(1);
});

it("카카오에 보내는 요청의 모양", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const replies = [{ access_token: "abc" }, { id: 1234567890 }, { id: 1234567890 }];
  const kakao = createKakao(
    { clientId: "key", clientSecret: "secret" },
    `${ORIGIN}/api/auth/kakao/callback`,
    async (url, init) => {
      calls.push({ url: String(url), init: init! });
      return Response.json(replies[calls.length - 1]);
    },
  );
  const authorize = new URL(kakao.authorizeUrl("login.x"));
  expect(authorize.origin + authorize.pathname).toBe("https://kauth.kakao.com/oauth/authorize");
  expect(Object.fromEntries(authorize.searchParams)).toEqual({
    response_type: "code",
    client_id: "key",
    redirect_uri: `${ORIGIN}/api/auth/kakao/callback`,
    state: "login.x",
  });

  const session = await kakao.signIn("code");
  await kakao.unlink(session.accessToken);
  expect(session.id).toBe("1234567890");
  expect(calls.map((call) => call.url)).toEqual([
    "https://kauth.kakao.com/oauth/token",
    "https://kapi.kakao.com/v1/user/access_token_info",
    "https://kapi.kakao.com/v1/user/unlink",
  ]);
  expect(Object.fromEntries(calls[0]!.init.body as URLSearchParams)).toMatchObject({
    grant_type: "authorization_code",
    client_secret: "secret",
    code: "code",
  });
});

it("구글에 보내는 요청의 모양과 ID 토큰 확인", async () => {
  const now = Date.parse("2027-01-10T12:00:00+09:00");
  const good = { iss: "https://accounts.google.com", aud: "id", sub: "1097", exp: now / 1000 + 60 };
  const calls: { url: string; init: RequestInit }[] = [];
  const google = (claims: object) =>
    createGoogle(
      { clientId: "id", clientSecret: "secret" },
      `${ORIGIN}/api/auth/google/callback`,
      async (url, init) => {
        calls.push({ url: String(url), init: init! });
        // 연결을 끊는 응답은 비어 있다.
        if (String(url).endsWith("/revoke")) return new Response(null, { status: 200 });
        const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
        return Response.json({ access_token: "abc", id_token: `header.${payload}.signature` });
      },
      () => now,
    );

  const authorize = new URL(google(good).authorizeUrl("login.google.x"));
  expect(authorize.origin + authorize.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
  expect(authorize.searchParams.get("scope")).toBe("openid");
  const session = await google(good).signIn("code");
  expect(session).toEqual({ id: "1097", accessToken: "abc" });
  await google(good).unlink(session.accessToken);
  expect(calls.map((call) => call.url)).toEqual([
    "https://oauth2.googleapis.com/token",
    "https://oauth2.googleapis.com/revoke",
  ]);
  for (const wrong of [{ aud: "other" }, { iss: "https://evil.test" }, { exp: now / 1000 }, { sub: "" }]) {
    await expect(google({ ...good, ...wrong }).signIn("code")).rejects.toThrow("구글");
  }
});
