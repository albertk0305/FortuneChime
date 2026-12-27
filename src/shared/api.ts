import type { Category, Grade, Language, LocalizedText } from "./fortune.ts";

export interface StateResponse {
  /** 한국 시간 날짜, YYYY-MM-DD */
  today: string;
  /** 다음 한국 시간 자정, UTC 밀리초 */
  nextResetAt: number;
  drawnToday: Category[];
  languages: Language[];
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
}

export type ErrorCode =
  | "INVALID_REQUEST"
  | "NO_TOKEN"
  | "BAD_ORIGIN"
  | "NOT_FOUND"
  | "ALREADY_DRAWN"
  | "INTERNAL";

export interface ErrorResponse {
  error: { code: ErrorCode; message: string };
}
