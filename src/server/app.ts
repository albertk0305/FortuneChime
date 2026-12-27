import { randomInt } from "node:crypto";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import { z } from "zod";
import type { DrawResponse, ErrorCode, ErrorResponse, StateResponse } from "../shared/api.ts";
import { CATEGORIES, FORTUNES_PER_CATEGORY } from "../shared/fortune.ts";
import type { Config } from "./config.ts";
import type { Fortunes } from "./content.ts";
import type { Db } from "./db.ts";
import { createDrawStore } from "./draws.ts";
import { kstDate, nextKstMidnight } from "./kst.ts";
import { createToken, hashToken, readToken, writeToken } from "./token.ts";

interface Options {
  config: Pick<Config, "publicOrigin" | "cookieSecure" | "languages" | "newYear">;
  db: Db;
  fortunes: Fortunes;
  /** 테스트에서 시각과 번호를 고정할 때 쓴다. */
  now?: () => number;
  pickNumber?: () => number;
}

const MAX_BODY_BYTES = 4 * 1024;

const drawRequestSchema = z.object({
  category: z.enum(CATEGORIES),
  requestId: z.uuid(),
});

type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 500;

function fail(c: Context, status: ErrorStatus, code: ErrorCode, message: string) {
  return c.json({ error: { code, message } } satisfies ErrorResponse, status);
}

export function createApp({
  config,
  db,
  fortunes,
  now = Date.now,
  pickNumber = () => randomInt(1, FORTUNES_PER_CATEGORY + 1),
}: Options) {
  const store = createDrawStore({ db, fortunes, newYear: config.newYear, pickNumber });
  const app = new Hono();

  app.use(secureHeaders());

  app.use("/api/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });

  app.post("/api/*", async (c, next) => {
    // 공개 주소를 정하지 않은 개발 환경에서는 접속한 주소와 같은지만 본다.
    const expected = config.publicOrigin ?? `http://${c.req.header("Host")}`;
    if (c.req.header("Origin") !== expected) {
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

  app.get("/api/state", (c) => {
    const token = readToken(c, config.cookieSecure) ?? createToken();
    writeToken(c, config.cookieSecure, token);

    const time = now();
    return c.json({
      today: kstDate(time),
      nextResetAt: nextKstMidnight(time),
      drawnToday: store.drawnCategories(hashToken(token), time),
      languages: config.languages,
    } satisfies StateResponse);
  });

  app.post("/api/draws", async (c) => {
    const token = readToken(c, config.cookieSecure);
    if (!token) return fail(c, 401, "NO_TOKEN", "쿠키가 없습니다.");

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

  app.all("/api/*", (c) => fail(c, 404, "NOT_FOUND", "없는 주소입니다."));

  app.onError((error, c) => {
    console.error(error);
    return fail(c, 500, "INTERNAL", "서버 오류입니다.");
  });

  return app;
}
