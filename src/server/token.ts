import { createHash, randomBytes } from "node:crypto";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

const MAX_AGE_SECONDS = 400 * 24 * 60 * 60;
/** 32바이트를 base64url로 적은 모양. */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

// __Host- 접두사는 Secure 쿠키에만 쓸 수 있다.
const cookieName = (secure: boolean) => (secure ? "__Host-fc_token" : "fc_token");

export function readToken(c: Context, secure: boolean): string | undefined {
  const token = getCookie(c, cookieName(secure));
  return token && TOKEN_PATTERN.test(token) ? token : undefined;
}

export function writeToken(c: Context, secure: boolean, token: string): void {
  setCookie(c, cookieName(secure), token, {
    httpOnly: true,
    secure,
    sameSite: "Lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

/** 로그인 화면에 다녀오는 동안만 쓰는 쿠키. */
const LOGIN_SECONDS = 10 * 60;
const loginCookieName = (secure: boolean) => (secure ? "__Host-fc_login" : "fc_login");

export function writeLoginState(c: Context, secure: boolean, state: string): void {
  setCookie(c, loginCookieName(secure), state, {
    httpOnly: true,
    secure,
    // 카카오에서 돌아오는 이동에도 쿠키가 와야 하므로 Strict는 쓸 수 없다.
    sameSite: "Lax",
    path: "/",
    maxAge: LOGIN_SECONDS,
  });
}

/** 한 번 읽으면 지운다. */
export function takeLoginState(c: Context, secure: boolean): string | undefined {
  return deleteCookie(c, loginCookieName(secure), { secure, path: "/" });
}

/** 이 브라우저에서 오늘 처음 본 행운 아이템. 로그인하거나 로그아웃해 토큰이 바뀌어도 자정까지 같은 것을 보여준다. */
const luckyCookieName = (secure: boolean) => (secure ? "__Host-fc_lucky" : "fc_lucky");

/** 오늘 적어 둔 그림 이름을 돌려준다. 기기 시계가 틀려 쿠키가 남아 있어도 날짜가 다르면 쓰지 않는다. */
export function readLuckyImage(c: Context, secure: boolean, today: string): string | undefined {
  const [date, image] = getCookie(c, luckyCookieName(secure))?.split(":") ?? [];
  return date === today ? image : undefined;
}

export function writeLuckyImage(
  c: Context,
  secure: boolean,
  { today, image, maxAge }: { today: string; image: string; maxAge: number },
): void {
  setCookie(c, luckyCookieName(secure), `${today}:${image}`, {
    httpOnly: true,
    secure,
    sameSite: "Lax",
    path: "/",
    maxAge,
  });
}

export function createToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): Buffer {
  return createHash("sha256").update(token).digest();
}
