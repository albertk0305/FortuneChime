import { randomInt } from "node:crypto";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import { z } from "zod";
import {
  CHOICES,
  type ChoiceResponse,
  type CollectionResponse,
  type DrawResponse,
  type ErrorCode,
  type ErrorResponse,
  type KeepsResponse,
  LOGIN_PROVIDERS,
  type LoginProvider,
  type LoginResult,
  type LoginStartResponse,
  type StateResponse,
  type TiedResponse,
} from "../shared/api.ts";
import { CATEGORIES, CONCEPTS, FORTUNES_PER_CATEGORY, type LuckyItem } from "../shared/fortune.ts";
import { createAccountStore } from "./accounts.ts";
import type { Config } from "./config.ts";
import type { Fortunes } from "./content.ts";
import type { Db } from "./db.ts";
import { type ChoiceResult, createDrawStore } from "./draws.ts";
import { kstDate, nextKstMidnight } from "./kst.ts";
import type { LoginService, LoginServices } from "./login-services.ts";
import { clientIp, createRateLimiter } from "./rate-limit.ts";
import { pickLuckyItem } from "./lucky.ts";
import {
  createToken,
  hashToken,
  readLuckyImage,
  readToken,
  takeLoginState,
  writeLoginState,
  writeLuckyImage,
  writeToken,
} from "./token.ts";

interface Options {
  config: Pick<Config, "publicOrigin" | "cookieSecure" | "languages" | "newYear"> &
    Partial<Pick<Config, "maxRequestsPerSecond" | "kakaoJavascriptKey">>;
  db: Db;
  fortunes: Fortunes;
  luckyItems: readonly LuckyItem[];
  /** 넣은 로그인 방법만 켠다. */
  logins?: LoginServices;
  /** 테스트에서 시각과 번호를 고정할 때 쓴다. */
  now?: () => number;
  pickNumber?: () => number;
}

const MAX_BODY_BYTES = 4 * 1024;

const MINUTE_MS = 60_000;
const DRAWS_PER_IP_PER_MINUTE = 120;
const REQUESTS_PER_VISITOR_PER_MINUTE = 60;

const choiceRequestSchema = z.object({
  choice: z.enum(CHOICES),
  replaceDrawId: z.string().max(64).optional(),
});

const loginStartSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("login"), over14: z.literal(true) }),
  z.object({ action: z.literal("link") }),
  z.object({ action: z.literal("withdraw") }),
]);

const drawRequestSchema = z.object({
  category: z.enum(CATEGORIES),
  requestId: z.uuid(),
  // 콘셉트를 보내지 않던 이전 화면을 열어 둔 사람도 뽑을 수 있게 한다.
  concept: z.enum(CONCEPTS).default("proverb"),
});

type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 429 | 500 | 503;

function fail(c: Context, status: ErrorStatus, code: ErrorCode, message: string) {
  return c.json({ error: { code, message } } satisfies ErrorResponse, status);
}

const choiceErrors: Record<
  Exclude<ChoiceResult["status"], "chosen">,
  [status: ErrorStatus, code: ErrorCode, message: string]
> = {
  "not-found": [404, "DRAW_NOT_FOUND", "없는 운세입니다."],
  "already-chosen": [409, "ALREADY_CHOSEN", "이미 선택한 운세예요."],
  "keep-full": [409, "KEEP_FULL", "보관함이 가득 찼어요."],
  "keep-changed": [409, "KEEP_CHANGED", "빼려던 운세가 보관함에 없어요."],
};

export function createApp({
  config,
  db,
  fortunes,
  luckyItems,
  logins = {},
  now = Date.now,
  pickNumber = () => randomInt(1, FORTUNES_PER_CATEGORY + 1),
}: Options) {
  const store = createDrawStore({
    db,
    fortunes,
    newYear: config.newYear,
    pickNumber,
  });
  const accounts = createAccountStore(db);
  const enabledProviders = LOGIN_PROVIDERS.filter((provider) => logins[provider]);
  const app = new Hono();

  app.use(secureHeaders());

  app.use("/api/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });

  const perServer =
    config.maxRequestsPerSecond === undefined
      ? undefined
      : createRateLimiter(config.maxRequestsPerSecond, 1000);
  const perVisitor = createRateLimiter(REQUESTS_PER_VISITOR_PER_MINUTE, MINUTE_MS);
  const drawsPerIp = createRateLimiter(DRAWS_PER_IP_PER_MINUTE, MINUTE_MS);

  function isAllowedOrigin(origin: string | undefined, host: string | undefined): boolean {
    if (config.publicOrigin) return origin === config.publicOrigin;
    // 공개 주소가 없는 개발, 시험 환경. 임시 터널 주소는 켤 때마다 바뀌므로 접속한 주소와 같은지만 본다.
    return origin !== undefined && host !== undefined && URL.parse(origin)?.host === host;
  }

  /** 한도를 넘었으면 거절하는 응답을 돌려준다. */
  function reject(c: Context, status: 429 | 503, retryAfter: number | undefined) {
    if (retryAfter === undefined) return undefined;
    c.header("Retry-After", String(retryAfter));
    return status === 429
      ? fail(c, 429, "RATE_LIMITED", "요청이 너무 많습니다.")
      : fail(c, 503, "BUSY", "서버가 붐빕니다.");
  }

  app.use("/api/*", async (c, next) => {
    // 서버가 붐벼도 외부 감시에는 살아 있다고 답해야 한다.
    if (c.req.path === "/api/health") return next();
    const time = now();
    const token = readToken(c, config.cookieSecure);
    const rejected =
      reject(c, 503, perServer?.hit("all", time)) ??
      (token ? reject(c, 429, perVisitor.hit(token, time)) : undefined);
    return rejected ?? next();
  });

  app.post("/api/*", async (c, next) => {
    if (!isAllowedOrigin(c.req.header("Origin"), c.req.header("Host"))) {
      return fail(c, 403, "BAD_ORIGIN", "허용하지 않은 주소에서 보낸 요청입니다.");
    }
    const type = c.req.header("Content-Type")?.split(";")[0]?.trim().toLowerCase();
    if (type !== "application/json") {
      return fail(c, 400, "INVALID_REQUEST", "JSON만 받습니다.");
    }
    await next();
  });

  app.post(
    "/api/*",
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) => fail(c, 400, "INVALID_REQUEST", "요청이 너무 큽니다."),
    }),
  );

  app.get("/api/health", (c) => {
    try {
      db.prepare("SELECT count(*) FROM users").get();
      return c.json({ ok: true });
    } catch {
      return c.json({ ok: false }, 503);
    }
  });

  /** 오늘 이 브라우저에서 처음 본 아이템을 자정까지 유지한다. 목록에서 빠진 아이템이면 새로 고른다. */
  function luckyItemFor(c: Context, seed: Buffer, time: number): LuckyItem {
    const today = kstDate(time);
    const seen = readLuckyImage(c, config.cookieSecure, today);
    const kept = luckyItems.find((item) => item.image === seen);
    if (kept) return kept;
    const item = pickLuckyItem(luckyItems, seed, today);
    const maxAge = Math.ceil((nextKstMidnight(time) - time) / 1000);
    writeLuckyImage(c, config.cookieSecure, { today, image: item.image, maxAge });
    return item;
  }

  app.get("/api/state", (c) => {
    const token = readToken(c, config.cookieSecure) ?? createToken();
    writeToken(c, config.cookieSecure, token);

    const time = now();
    const tokenHash = hashToken(token);
    const account = accounts.find(tokenHash);
    accounts.touch(tokenHash, time);
    return c.json({
      today: kstDate(time),
      nextResetAt: nextKstMidnight(time),
      drawnToday: store.drawnCategories(tokenHash, time),
      languages: config.languages,
      luckyItem: luckyItemFor(c, account?.luckySeed ?? tokenHash, time),
      stats: store.stats(time),
      login: { providers: enabledProviders, linked: account?.providers ?? [] },
      kakaoJavascriptKey: config.kakaoJavascriptKey,
    } satisfies StateResponse);
  });

  app.post("/api/draws", async (c) => {
    const token = readToken(c, config.cookieSecure);
    if (!token) return fail(c, 401, "NO_TOKEN", "쿠키가 없습니다.");

    const ip = clientIp(c);
    const rejected = ip === undefined ? undefined : reject(c, 429, drawsPerIp.hit(ip, now()));
    if (rejected) return rejected;

    const body = drawRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return fail(c, 400, "INVALID_REQUEST", "요청 형식이 틀렸습니다.");

    const result = store.draw(hashToken(token), body.data, now());
    if (result.status === "already-drawn") {
      return fail(c, 409, "ALREADY_DRAWN", "오늘은 이미 뽑았어요.");
    }
    return c.json(
      { draw: result.draw } satisfies DrawResponse,
      result.status === "created" ? 201 : 200,
    );
  });

  app.post("/api/draws/:id/choice", async (c) => {
    const token = readToken(c, config.cookieSecure);
    if (!token) return fail(c, 401, "NO_TOKEN", "쿠키가 없습니다.");

    const body = choiceRequestSchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return fail(c, 400, "INVALID_REQUEST", "요청 형식이 틀렸습니다.");

    const result = store.choose(hashToken(token), c.req.param("id"), body.data, now());
    if (result.status !== "chosen") return fail(c, ...choiceErrors[result.status]);
    return c.json({ choice: body.data.choice, slot: result.slot } satisfies ChoiceResponse);
  });

  app.get("/api/keeps", (c) => {
    // 쿠키가 없으면 뽑은 적도 없으므로 빈 보관함과 같다.
    const token = readToken(c, config.cookieSecure) ?? "";
    return c.json(store.keeps(hashToken(token)) satisfies KeepsResponse);
  });

  app.get("/api/collection", (c) => {
    const token = readToken(c, config.cookieSecure) ?? "";
    return c.json(store.collection(hashToken(token)) satisfies CollectionResponse);
  });

  app.get("/api/tied", (c) => c.json(store.tied(now()) satisfies TiedResponse));

  function startLogin(c: Context, provider: LoginProvider, service: LoginService, action: string) {
    // 다른 서비스의 화면에서 돌아온 것과 섞이지 않게 서비스 이름도 넣는다.
    const state = `${action}.${provider}.${createToken()}`;
    writeLoginState(c, config.cookieSecure, state);
    return service.authorizeUrl(state);
  }

  app.post("/api/auth/:provider/start", async (c) => {
    const provider = enabledProviders.find((item) => item === c.req.param("provider"));
    const service = provider && logins[provider];
    if (!service) return fail(c, 404, "NOT_FOUND", "꺼져 있는 로그인입니다.");
    if (!readToken(c, config.cookieSecure)) return fail(c, 401, "NO_TOKEN", "쿠키가 없습니다.");
    const body = loginStartSchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return fail(c, 400, "INVALID_REQUEST", "요청 형식이 틀렸습니다.");
    const url = startLogin(c, provider, service, body.data.action);
    return c.json({ url } satisfies LoginStartResponse);
  });

  // 로그인 서비스가 사용자의 브라우저를 이 주소로 돌려보낸다. 결과는 메인 화면이 알려준다.
  app.get("/api/auth/:provider/callback", async (c) => {
    const finish = (result: LoginResult) => c.redirect(`/?login=${result}`);
    const provider = enabledProviders.find((item) => item === c.req.param("provider"));
    const service = provider && logins[provider];
    if (!service) return finish("failed");

    const expected = takeLoginState(c, config.cookieSecure);
    const token = readToken(c, config.cookieSecure);
    // 시작한 브라우저가 아니면 남의 계정으로 로그인시키는 공격일 수 있어 받지 않는다.
    if (!expected || !token || c.req.query("state") !== expected) return finish("expired");
    const [action, startedWith] = expected.split(".");
    if (startedWith !== provider) return finish("expired");
    const withdrawing = action === "withdraw";

    const code = c.req.query("code");
    if (!code) {
      if (withdrawing) return finish("unfinished");
      return finish(c.req.query("error") === "access_denied" ? "canceled" : "failed");
    }

    const tokenHash = hashToken(token);
    try {
      const { id, accessToken } = await service.signIn(code);
      if (action === "link") {
        return finish(accounts.link(provider, id, tokenHash, now()) ? "linked" : "taken");
      }
      const newToken = createToken();
      if (withdrawing) {
        if (!accounts.owns(provider, id, tokenHash)) return finish("mismatch");
        await service.unlink(accessToken);
        const result = accounts.withdraw(provider, id, tokenHash);
        if (result.status === "mismatch") return finish("mismatch");
        if (result.status === "remaining") {
          // 연결을 끊으려면 서비스마다 본인 확인이 필요해 이어서 다음 화면으로 보낸다.
          const next = logins[result.next];
          if (!next) return finish("unfinished");
          return c.redirect(startLogin(c, result.next, next, "withdraw"));
        }
      } else {
        accounts.logIn(provider, id, tokenHash, hashToken(newToken), now());
      }
      store.resetStats();
      writeToken(c, config.cookieSecure, newToken);
      return finish(withdrawing ? "withdrawn" : "done");
    } catch (error) {
      console.error("로그인을 마치지 못했습니다.", error);
      return finish(withdrawing ? "unfinished" : "failed");
    }
  });

  app.post("/api/auth/logout", (c) => {
    const token = readToken(c, config.cookieSecure);
    if (token && accounts.logOut(hashToken(token))) {
      writeToken(c, config.cookieSecure, createToken());
    }
    return c.json({ ok: true });
  });

  app.all("/api/*", (c) => fail(c, 404, "NOT_FOUND", "없는 주소입니다."));

  app.onError((error, c) => {
    console.error(error);
    return fail(c, 500, "INTERNAL", "서버 오류입니다.");
  });

  return app;
}
