export const CATEGORIES = ["general", "love", "work", "money", "health", "study"] as const;
export type Category = (typeof CATEGORIES)[number];

export const GRADES = [
  "daikichi",
  "kichi",
  "chukichi",
  "shokichi",
  "suekichi",
  "kyo",
  "daikyo",
] as const;
export type Grade = (typeof GRADES)[number];

/** 종류마다 등급별로 들어가는 번호의 수. 합은 FORTUNES_PER_CATEGORY와 같다. */
export const GRADE_COUNTS: Record<Grade, number> = {
  daikichi: 3,
  kichi: 5,
  chukichi: 3,
  shokichi: 3,
  suekichi: 2,
  kyo: 3,
  daikyo: 1,
};

export const FORTUNES_PER_CATEGORY = 20;

export const LANGUAGES = ["ko", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export interface FortuneText {
  summary: string;
  /** 옛 격언의 출처. 속담과 새로 지은 문구에는 없다. */
  source?: string;
  detail: string;
}

/** 행운 아이템의 이름. 켜 둔 언어만 들어 있다. */
export type LuckyItem = Partial<Record<Language, string>>;

/** 켜 둔 언어의 문구만 들어 있다. */
export type LocalizedText = Partial<Record<Language, FortuneText>>;
