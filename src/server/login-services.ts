import type { LoginProvider } from "../shared/api.ts";

/** 로그인 서비스에서 회원번호만 받는다. 받은 토큰은 저장하지 않는다. */
const TIMEOUT_MS = 8000;

export interface LoginKeys {
  clientId: string;
  clientSecret: string;
}

export interface LoginSession {
  id: string;
  accessToken: string;
}

export interface LoginService {
  authorizeUrl: (state: string) => string;
  /** 로그인 화면이 돌려준 코드로 회원번호를 확인한다. */
  signIn: (code: string) => Promise<LoginSession>;
  /** 우리 서비스와 그 계정의 연결을 끊는다. */
  unlink: (accessToken: string) => Promise<void>;
}

export type LoginServices = Partial<Record<LoginProvider, LoginService>>;
type Reply = Record<string, unknown>;

function createCaller(request: typeof fetch) {
  return async (step: string, url: string, init: RequestInit): Promise<Reply> => {
    const response = await request(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body = (await response.json().catch(() => ({}))) as Reply;
    if (!response.ok) {
      // 코드와 토큰은 로그에 남기지 않고, 서비스가 준 오류 번호만 남긴다.
      const reason = body.error_code ?? body.code ?? body.error ?? "";
      throw new Error(`${step} 실패: ${response.status} ${String(reason)}`);
    }
    return body;
  };
}

function tokenRequest(keys: LoginKeys, redirectUri: string, code: string): RequestInit {
  return {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: keys.clientId,
      client_secret: keys.clientSecret,
      redirect_uri: redirectUri,
      code,
    }),
  };
}

export function createKakao(
  keys: LoginKeys,
  redirectUri: string,
  request: typeof fetch = fetch,
): LoginService {
  const call = createCaller(request);
  return {
    authorizeUrl(state) {
      const query = new URLSearchParams({
        response_type: "code",
        client_id: keys.clientId,
        redirect_uri: redirectUri,
        state,
      });
      return `https://kauth.kakao.com/oauth/authorize?${query}`;
    },
    async signIn(code) {
      const { access_token: accessToken } = await call(
        "카카오 토큰 받기",
        "https://kauth.kakao.com/oauth/token",
        tokenRequest(keys, redirectUri, code),
      );
      if (typeof accessToken !== "string") throw new Error("카카오 토큰이 없습니다.");
      const { id } = await call(
        "카카오 회원번호 확인",
        "https://kapi.kakao.com/v1/user/access_token_info",
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (typeof id !== "number" || !Number.isSafeInteger(id)) {
        throw new Error("카카오 회원번호가 없습니다.");
      }
      return { id: String(id), accessToken };
    },
    async unlink(accessToken) {
      await call("카카오 연결 끊기", "https://kapi.kakao.com/v1/user/unlink", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
    },
  };
}

export function createGoogle(
  keys: LoginKeys,
  redirectUri: string,
  request: typeof fetch = fetch,
  now: () => number = Date.now,
): LoginService {
  const call = createCaller(request);

  /**
   * ID 토큰에서 회원번호를 꺼낸다. 구글 서버에서 HTTPS로 직접 받은 것만 넣으므로 서명은 따로 확인하지 않는다.
   * 화면이 보낸 토큰에는 쓰면 안 된다.
   */
  function subjectOf(idToken: unknown): string {
    if (typeof idToken !== "string") throw new Error("구글 ID 토큰이 없습니다.");
    const payload = Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString("utf8");
    const { iss, aud, exp, sub } = JSON.parse(payload) as Reply;
    const issued = iss === "https://accounts.google.com" || iss === "accounts.google.com";
    if (!issued || aud !== keys.clientId || typeof exp !== "number" || exp * 1000 <= now()) {
      throw new Error("구글 ID 토큰이 우리 것이 아니거나 만료되었습니다.");
    }
    if (typeof sub !== "string" || sub === "") throw new Error("구글 회원번호가 없습니다.");
    return sub;
  }

  return {
    authorizeUrl(state) {
      const query = new URLSearchParams({
        response_type: "code",
        client_id: keys.clientId,
        redirect_uri: redirectUri,
        // 이름과 이메일은 요청하지 않는다.
        scope: "openid",
        prompt: "select_account",
        state,
      });
      return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
    },
    async signIn(code) {
      const token = await call(
        "구글 토큰 받기",
        "https://oauth2.googleapis.com/token",
        tokenRequest(keys, redirectUri, code),
      );
      if (typeof token.access_token !== "string") throw new Error("구글 토큰이 없습니다.");
      return { id: subjectOf(token.id_token), accessToken: token.access_token };
    },
    async unlink(accessToken) {
      await call("구글 연결 끊기", "https://oauth2.googleapis.com/revoke", {
        method: "POST",
        body: new URLSearchParams({ token: accessToken }),
      });
    },
  };
}
