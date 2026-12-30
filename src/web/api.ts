import type {
  ChoiceRequest,
  ChoiceResponse,
  CollectionResponse,
  DrawRequest,
  DrawResponse,
  ErrorCode,
  ErrorResponse,
  KeepsResponse,
  LoginProvider,
  LoginStartRequest,
  LoginStartResponse,
  StateResponse,
  TiedResponse,
} from "../shared/api.ts";

const TIMEOUT_MS = 10_000;

/** 서버가 답하지 않았거나 알 수 없는 답을 주면 NETWORK다. */
export type ApiErrorCode = ErrorCode | "NETWORK";

export class ApiError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode) {
    super(code);
    this.code = code;
  }
}

export function errorCode(error: unknown): ApiErrorCode {
  return error instanceof ApiError ? error.code : "NETWORK";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    body = await response.json();
  } catch {
    throw new ApiError("NETWORK");
  }
  if (!response.ok) {
    throw new ApiError((body as Partial<ErrorResponse>).error?.code ?? "NETWORK");
  }
  return body as T;
}

let pendingState: Promise<StateResponse> | undefined;

/** 첫 방문에 동시에 두 번 부르면 서로 다른 쿠키를 받으므로 진행 중인 요청을 함께 쓴다. */
export function fetchState(): Promise<StateResponse> {
  pendingState ??= request<StateResponse>("/api/state").finally(() => {
    pendingState = undefined;
  });
  return pendingState;
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export const fetchTied = () => request<TiedResponse>("/api/tied");
export const fetchCollection = () => request<CollectionResponse>("/api/collection");
export const fetchKeeps = () => request<KeepsResponse>("/api/keeps");

export function postChoice(drawId: string, body: ChoiceRequest): Promise<ChoiceResponse> {
  return post(`/api/draws/${encodeURIComponent(drawId)}/choice`, body);
}

export function postLoginStart(
  provider: LoginProvider,
  body: LoginStartRequest,
): Promise<LoginStartResponse> {
  return post(`/api/auth/${provider}/start`, body);
}

export const postLogout = () => post<{ ok: true }>("/api/auth/logout", {});

export async function postDraw(body: DrawRequest): Promise<DrawResponse> {
  const send = () => post<DrawResponse>("/api/draws", body);
  try {
    return await send();
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== "NO_TOKEN") throw error;
    // 화면을 켜 둔 사이 쿠키가 지워졌을 수 있다. 다시 받아 한 번만 더 보낸다.
    await fetchState();
    return await send();
  }
}

/** crypto.randomUUID는 HTTP로 연 나스 주소에서 쓸 수 없어 직접 만든다. */
export function createRequestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
