import type { Category, Concept, Grade, Language, LocalizedText, LuckyItem } from "./fortune.ts";

/** 모두가 뽑은 기록의 통계 */
export interface Stats {
  /** 오늘 뽑힌 수 */
  today: number;
  /** 지난주 월요일부터 일요일까지 가장 많이 뽑힌 종류. 기록이 없으면 없다. */
  lastWeekTopCategory?: Category;
}

export interface StateResponse {
  /** 한국 시간 날짜, YYYY-MM-DD */
  today: string;
  /** 다음 한국 시간 자정, UTC 밀리초 */
  nextResetAt: number;
  drawnToday: Category[];
  languages: Language[];
  /** 오늘의 행운 아이템. 오늘 하나라도 뽑은 사람에게만 있다. */
  luckyItem?: LuckyItem;
  stats: Stats;
}

export interface DrawRequest {
  category: Category;
  requestId: string;
  /** 뽑을 때 고른 콘셉트. 뽑은 뒤에는 바뀌지 않는다. */
  concept: Concept;
}

export interface Draw {
  id: string;
  category: Category;
  number: number;
  grade: Grade;
  /** 뽑을 때 고른 콘셉트의 문구 */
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

/** 도감의 한 칸. 한 번이라도 뽑은 운세만 있다. */
export interface CollectedFortune {
  category: Category;
  number: number;
  grade: Grade;
  /** 뽑은 적이 있는 콘셉트의 한 줄만 담는다. 풀이까지 다시 보려면 보관해야 한다. */
  summary: Partial<Record<Concept, Partial<Record<Language, string>>>>;
  /** 달(YYYY-MM)마다 뽑은 횟수 */
  counts: Record<string, number>;
}

export interface CollectionResponse {
  items: CollectedFortune[];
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
