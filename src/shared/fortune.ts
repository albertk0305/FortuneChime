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

/** 오미쿠지에 적는 등급의 한자. 글자를 바꾸면 assets/fonts/grade-hanja.woff2도 다시 만들어야 한다. */
export const GRADE_HANJA: Record<Grade, string> = {
  daikichi: "大吉",
  kichi: "吉",
  chukichi: "中吉",
  shokichi: "小吉",
  suekichi: "末吉",
  kyo: "凶",
  daikyo: "大凶",
};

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

/** 문구의 콘셉트. 번호와 등급은 같고 글만 다르다. 처음에는 맨 앞의 것을 보여준다. */
export const CONCEPTS = ["proverb", "flower", "tea"] as const;
export type Concept = (typeof CONCEPTS)[number];

export interface FortuneText {
  /** 속담과 격언 콘셉트에서는 짧은 문구, 꽃말과 차 콘셉트에서는 꽃이나 차의 이름 */
  summary: string;
  /** 꽃말, 또는 차 콘셉트의 한 줄 문구. 속담과 격언 콘셉트에는 없다. */
  meaning?: string;
  /** "flowers/rose"처럼 폴더를 붙인 그림의 이름. 속담과 격언 콘셉트에는 없다. */
  image?: string;
  /** 옛 격언의 출처. 속담과 새로 지은 문구에는 없다. */
  source?: string;
  detail: string;
}

/** 행운 아이템의 이름과 그림. 이름은 켜 둔 언어만 들어 있다. */
export type LuckyItem = Partial<Record<Language, string>> & { image: string };

/** 켜 둔 언어의 문구만 들어 있다. */
export type LocalizedText = Partial<Record<Language, FortuneText>>;

/** 콘셉트별 문구 */
export type FortuneTexts = Record<Concept, LocalizedText>;
