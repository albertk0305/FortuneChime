import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import {
  CATEGORIES,
  CONCEPTS,
  FORTUNES_PER_CATEGORY,
  GRADE_COUNTS,
  GRADES,
  type Category,
  type Concept,
  type FortuneTexts,
  type Grade,
  type Language,
  type LocalizedText,
  type LuckyItem,
} from "../shared/fortune.ts";

export interface Fortune {
  grade: Grade;
  text: FortuneTexts;
}

/** 한 콘셉트의 문구 */
interface ConceptFortune {
  grade: Grade;
  text: LocalizedText;
}

export type Fortunes = Record<Category, ReadonlyMap<number, Fortune>>;

const line = z.string().trim().min(1);
/** 꽃, 차, 행운 아이템에 이름이 같은 그림이 있을 수 있어, 화면에서 구분하도록 폴더 이름을 붙인다. */
const pictureIn = (folder: string) =>
  z
    .string()
    .regex(/^[a-z]+(-[a-z]+)*$/)
    .transform((name) => `${folder}/${name}`);
const withPicture = (folder: string) =>
  z.strictObject({ summary: line, meaning: line, image: pictureIn(folder), detail: line });
const textSchemas = {
  proverb: z.strictObject({ summary: line, source: line.optional(), detail: line }),
  flower: withPicture("flowers"),
  tea: withPicture("teas"),
} satisfies Record<Concept, z.ZodType>;

const fileSchema = (concept: Concept) => {
  const text = textSchemas[concept].optional();
  return z.array(
    z.strictObject({
      number: z.int().min(1).max(FORTUNES_PER_CATEGORY),
      grade: z.enum(GRADES),
      text: z.strictObject({ ko: text, en: text }),
    }),
  );
};

const nameSchema = z.string().trim().min(1);
const luckyItemsSchema = z
  .array(
    z.strictObject({
      ko: nameSchema.optional(),
      en: nameSchema.optional(),
      image: pictureIn("lucky"),
    }),
  )
  .min(1);

/** 행운 아이템 목록을 읽고 검사한다. 켜 둔 언어의 이름이 빠져 있으면 예외를 던진다. */
export function loadLuckyItems(path: string, languages: readonly Language[]): LuckyItem[] {
  const parsed = luckyItemsSchema.safeParse(JSON.parse(readFileSync(path, "utf8")));
  if (!parsed.success) {
    throw new Error(`${path}: 형식이 틀렸습니다.\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data.map((names, index) => {
    const enabled: LuckyItem = { image: names.image };
    for (const language of languages) {
      const name = names[language];
      if (!name) throw new Error(`${path}: ${index + 1}번째에 ${language} 이름이 없습니다.`);
      enabled[language] = name;
    }
    return enabled;
  });
}

/** 문구 파일을 읽고 검사한다. 하나라도 틀리면 예외를 던져 서버가 켜지지 않게 한다. */
export function loadFortunes(dir: string, languages: readonly Language[]): Fortunes {
  const entries = CATEGORIES.map((category) => {
    const read = (concept: Concept) => {
      const path = join(dir, concept, `${category}.json`);
      return parseFortunes(JSON.parse(readFileSync(path, "utf8")), languages, path, concept);
    };
    const byConcept = { proverb: read("proverb"), flower: read("flower"), tea: read("tea") };
    return [category, mergeConcepts(byConcept, category)];
  });
  return Object.fromEntries(entries) as Fortunes;
}

/** 어떤 콘셉트로 뽑아도 확률이 같도록, 같은 번호의 등급이 모두 같은지 확인하고 합친다. */
export function mergeConcepts(
  byConcept: Record<Concept, ReadonlyMap<number, ConceptFortune>>,
  source: string,
): ReadonlyMap<number, Fortune> {
  const merged = new Map<number, Fortune>();
  for (const [number, { grade }] of byConcept.proverb) {
    const texts = CONCEPTS.map((concept) => {
      const fortune = byConcept[concept].get(number);
      if (fortune?.grade !== grade) {
        throw new Error(`${source}: ${number}번의 등급이 콘셉트마다 다릅니다.`);
      }
      return [concept, fortune.text];
    });
    merged.set(number, { grade, text: Object.fromEntries(texts) as FortuneTexts });
  }
  return merged;
}

export function parseFortunes(
  json: unknown,
  languages: readonly Language[],
  source: string,
  concept: Concept = "proverb",
): ReadonlyMap<number, ConceptFortune> {
  const parsed = fileSchema(concept).safeParse(json);
  if (!parsed.success) {
    throw new Error(`${source}: 형식이 틀렸습니다.\n${z.prettifyError(parsed.error)}`);
  }

  const fortunes = new Map<number, ConceptFortune>();
  for (const { number, grade, text } of parsed.data) {
    if (fortunes.has(number)) throw new Error(`${source}: ${number}번이 두 번 나옵니다.`);

    const enabled: LocalizedText = {};
    for (const language of languages) {
      const localized = text[language];
      if (!localized) throw new Error(`${source}: ${number}번에 ${language} 문구가 없습니다.`);
      enabled[language] = localized;
    }
    fortunes.set(number, { grade, text: enabled });
  }

  if (fortunes.size !== FORTUNES_PER_CATEGORY) {
    throw new Error(`${source}: 문구가 ${fortunes.size}개입니다. ${FORTUNES_PER_CATEGORY}개여야 합니다.`);
  }
  for (const grade of GRADES) {
    const count = [...fortunes.values()].filter((fortune) => fortune.grade === grade).length;
    if (count !== GRADE_COUNTS[grade]) {
      throw new Error(`${source}: ${grade}가 ${count}개입니다. ${GRADE_COUNTS[grade]}개여야 합니다.`);
    }
  }
  return fortunes;
}
