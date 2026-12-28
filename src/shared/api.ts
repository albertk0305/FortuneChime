import type { Category, Grade, Language, LocalizedText, LuckyItem } from "./fortune.ts";

export interface StateResponse {
  /** 한국 시간 날짜, YYYY-MM-DD */
  today: string;
  /** 다음 한국 시간 자정, UTC 밀리초 */
  nextResetAt: number;
  drawnToday: Category[];
  languages: Language[];
  /** 오늘의 행운 아이템. 오늘 하나라도 뽑은 사람에게만 있다. */
  luckyItem?: LuckyItem;
}

export interface DrawRequest {
  category: Category;
  requestId: string;
}

export interface Draw {
  id: string;
  category: Category;
  number: number;
  grade: Grade;
  text: LocalizedText;
  drawDate: string;
  newYear: boolean;
}

export interface DrawResponse {
  draw: Draw;
  /** 뽑은 날의 행운 아이템 */
  luckyItem: LuckyItem;
}

export const CHOICES = ["tie", "keep", "close"] as const;
export type Choice = (typeof CHOICES)[number];

export interface ChoiceRequest {
  choice: Choice;
  /** 보관함이 가득 찼을 때 뺄 운세의 ID */
  replaceDrawId?: string;
}

export interface ChoiceResponse {
  choice: Choice;
  /** 보관했을 때의 칸 번호 */
  slot?: number;
}

export const KEEP_SLOTS = 10;

export interface KeepsResponse {
  max: number;
  items: { slot: number; draw: Draw }[];
}

/** 누가 언제 묶었는지는 담지 않는다. */
export type TiedFortune = Pick<Draw, "id" | "category" | "grade" | "text">;

export interface TiedResponse {
  items: TiedFortune[];
  /** 지금부터 7일 전까지 묶인 수 */
  weeklyCount: number;
}

export type ErrorCode =
  | "INVALID_REQUEST"
  | "NO_TOKEN"
  | "BAD_ORIGIN"
  | "NOT_FOUND"
  | "DRAW_NOT_FOUND"
  | "ALREADY_DRAWN"
  | "ALREADY_CHOSEN"
  | "KEEP_FULL"
  | "KEEP_CHANGED"
  | "RATE_LIMITED"
  | "BUSY"
  | "INTERNAL";

export interface ErrorResponse {
  error: { code: ErrorCode; message: string };
}
