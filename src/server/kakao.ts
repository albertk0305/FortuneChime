/** 카카오 로그인 REST API. 회원번호만 쓰고 토큰은 저장하지 않는다. */
const AUTH_URL = "https://kauth.kakao.com/oauth";
const API_URL = "https://kapi.kakao.com/v1/user";
const TIMEOUT_MS = 8000;

export interface KakaoKeys {
  restApiKey: string;
  clientSecret: string;
}

export interface KakaoSession {
  id: string;
  accessToken: string;
}

export interface Kakao {
  authorizeUrl: (state: string) => string;
  /** 로그인 화면이 돌려준 코드로 회원번호를 확인한다. */
  signIn: (code: string) => Promise<KakaoSession>;
  /** 우리 서비스와 카카오계정의 연결을 끊는다. */
  unlink: (accessToken: string) => Promise<void>;
}

export function createKakao(
  { restApiKey, clientSecret }: KakaoKeys,
  redirectUri: string,
  request: typeof fetch = fetch,
): Kakao {
  async function call(step: string, url: string, init: RequestInit): Promise<Record<string, unknown>> {
    const response = await request(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      // 코드와 토큰은 로그에 남기지 않고, 카카오가 준 오류 번호만 남긴다.
      const reason = body.error_code ?? body.code ?? body.error ?? "";
      throw new Error(`카카오 ${step} 실패: ${response.status} ${String(reason)}`);
    }
    return body;
  }

  return {
    authorizeUrl(state) {
      const query = new URLSearchParams({
        response_type: "code",
        client_id: restApiKey,
        redirect_uri: redirectUri,
        state,
      });
      return `${AUTH_URL}/authorize?${query}`;
    },
    async signIn(code) {
      const token = await call("토큰 받기", `${AUTH_URL}/token`, {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: restApiKey,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          code,
        }),
      });
      const accessToken = token.access_token;
      if (typeof accessToken !== "string") throw new Error("카카오 토큰이 없습니다.");
      const { id } = await call("회원번호 확인", `${API_URL}/access_token_info`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (typeof id !== "number" || !Number.isSafeInteger(id)) {
        throw new Error("카카오 회원번호가 없습니다.");
      }
      return { id: String(id), accessToken };
    },
    async unlink(accessToken) {
      await call("연결 끊기", `${API_URL}/unlink`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
    },
  };
}
