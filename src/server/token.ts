import { createHash, randomBytes } from "node:crypto";
import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";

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

export function createToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): Buffer {
  return createHash("sha256").update(token).digest();
}
