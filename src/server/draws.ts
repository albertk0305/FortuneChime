import { randomUUID } from "node:crypto";
import {
  type Choice,
  type CollectedFortune,
  type ChoiceRequest,
  type CollectionResponse,
  type Draw,
  type DrawRequest,
  KEEP_SLOTS,
  type KeepsResponse,
  type TiedResponse,
} from "../shared/api.ts";
import type { Category, Concept, Language, LocalizedText, LuckyItem } from "../shared/fortune.ts";
import type { Config } from "./config.ts";
import type { Fortunes } from "./content.ts";
import type { Db } from "./db.ts";
import { kstDate } from "./kst.ts";
import { pickLuckyItem } from "./lucky.ts";
import { createStats } from "./stats.ts";

interface DrawRow {
  id: string;
  category: Category;
  number: number;
  draw_date: string;
  new_year: number | null;
  concept: Concept;
}

const TIED_LIMIT = 20;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export type ChoiceResult =
  | { status: "chosen"; slot?: number }
  | { status: "not-found" | "already-chosen" | "keep-full" | "keep-changed" };

export type DrawResult =
  | { status: "created" | "repeated"; draw: Draw; luckyItem: LuckyItem }
  | { status: "already-drawn" };

interface Dependencies {
  db: Db;
  fortunes: Fortunes;
  luckyItems: readonly LuckyItem[];
  newYear: Config["newYear"];
  /** 1~20 중 하나를 같은 확률로 돌려준다. */
  pickNumber: () => number;
}

export function createDrawStore({ db, fortunes, luckyItems, newYear, pickNumber }: Dependencies) {
  const stats = createStats(db);

  const selectUser = db.prepare<[Buffer], { user_id: number }>(
    "SELECT user_id FROM browsers WHERE token_hash = ?",
  );
  const insertUser = db.prepare<[number]>("INSERT INTO users (created_at) VALUES (?)");
  const insertBrowser = db.prepare<[Buffer, number | bigint, number]>(
    "INSERT INTO browsers (token_hash, user_id, created_at) VALUES (?, ?, ?)",
  );
  const selectDrawnCategories = db.prepare<[Buffer, string], { category: Category }>(
    `SELECT category FROM draws
     WHERE user_id = (SELECT user_id FROM browsers WHERE token_hash = ?) AND draw_date = ?
     ORDER BY drawn_at`,
  );
  const selectByRequest = db.prepare<[number | bigint, string], DrawRow>(
    `SELECT id, category, number, draw_date, new_year, concept FROM draws
     WHERE user_id = ? AND request_id = ?`,
  );
  const selectByDate = db.prepare<[number | bigint, Category, string]>(
    "SELECT 1 FROM draws WHERE user_id = ? AND category = ? AND draw_date = ?",
  );
  const selectByNewYear = db.prepare<[number | bigint, Category, number]>(
    "SELECT 1 FROM draws WHERE user_id = ? AND category = ? AND new_year = ?",
  );
  const insertDraw = db.prepare(
    `INSERT INTO draws (id, user_id, request_id, category, number, draw_date, drawn_at, new_year,
                        concept)
     VALUES (@id, @userId, @requestId, @category, @number, @draw_date, @drawnAt, @new_year,
             @concept)`,
  );

  const selectChoice = db.prepare<[string, Buffer], { user_id: number; choice: Choice | null }>(
    `SELECT user_id, choice FROM draws
     WHERE id = ? AND user_id = (SELECT user_id FROM browsers WHERE token_hash = ?)`,
  );
  const updateChoice = db.prepare<[Choice, number, string]>(
    "UPDATE draws SET choice = ?, chosen_at = ? WHERE id = ?",
  );
  const selectSlots = db.prepare<[number], { slot: number; draw_id: string }>(
    "SELECT slot, draw_id FROM keeps WHERE user_id = ?",
  );
  const deleteKeep = db.prepare<[number, number]>("DELETE FROM keeps WHERE user_id = ? AND slot = ?");
  const insertKeep = db.prepare<[number, number, string, number]>(
    "INSERT INTO keeps (user_id, slot, draw_id, kept_at) VALUES (?, ?, ?, ?)",
  );
  const selectKeeps = db.prepare<[Buffer], DrawRow & { slot: number }>(
    `SELECT keeps.slot, draws.id, draws.category, draws.number, draws.draw_date, draws.new_year,
            draws.concept
     FROM keeps JOIN draws ON draws.id = keeps.draw_id
     WHERE keeps.user_id = (SELECT user_id FROM browsers WHERE token_hash = ?)
     ORDER BY keeps.slot`,
  );
  const selectCollection = db.prepare<
    [Buffer],
    Pick<DrawRow, "category" | "number" | "concept"> & { month: string; count: number }
  >(
    `SELECT category, number, concept, substr(draw_date, 1, 7) AS month, count(*) AS count
     FROM draws
     WHERE user_id = (SELECT user_id FROM browsers WHERE token_hash = ?)
     GROUP BY category, number, concept, month ORDER BY category, number, month`,
  );
  const selectTied = db.prepare<[number], Omit<DrawRow, "draw_date" | "new_year">>(
    `SELECT id, category, number, concept FROM draws
     WHERE choice = 'tie' ORDER BY chosen_at DESC LIMIT ?`,
  );
  const countTied = db.prepare<[number], { count: number }>(
    "SELECT count(*) AS count FROM draws WHERE choice = 'tie' AND chosen_at > ?",
  );

  function findOrCreateUser(tokenHash: Buffer, now: number): number | bigint {
    const existing = selectUser.get(tokenHash);
    if (existing) return existing.user_id;
    const userId = insertUser.run(now).lastInsertRowid;
    insertBrowser.run(tokenHash, userId, now);
    return userId;
  }

  /** 새해 첫 운세면 그 연도, 아니면 null. */
  function newYearMark(userId: number | bigint, category: Category, date: string): number | null {
    if (date < newYear.start || date > newYear.end) return null;
    const year = Number(newYear.start.slice(0, 4));
    return selectByNewYear.get(userId, category, year) ? null : year;
  }

  function fortuneOf({ category, number }: Pick<DrawRow, "category" | "number">) {
    const fortune = fortunes[category].get(number);
    if (!fortune) throw new Error(`문구가 없습니다: ${category} ${number}번`);
    return fortune;
  }

  function toDraw(row: DrawRow): Draw {
    const fortune = fortuneOf(row);
    return {
      id: row.id,
      category: row.category,
      number: row.number,
      grade: fortune.grade,
      text: fortune.text[row.concept],
      drawDate: row.draw_date,
      newYear: row.new_year !== null,
    };
  }

  const luckyItemOf = (userId: number | bigint, date: string) =>
    pickLuckyItem(luckyItems, Number(userId), date);

  const draw = db.transaction(
    (tokenHash: Buffer, request: DrawRequest, now: number): DrawResult => {
      const userId = findOrCreateUser(tokenHash, now);

      // 응답이 끊겨 다시 보낸 요청. 그사이 자정이 지났어도 처음 결과를 돌려준다.
      const repeated = selectByRequest.get(userId, request.requestId);
      if (repeated) {
        return {
          status: "repeated",
          draw: toDraw(repeated),
          luckyItem: luckyItemOf(userId, repeated.draw_date),
        };
      }

      const date = kstDate(now);
      if (selectByDate.get(userId, request.category, date)) return { status: "already-drawn" };

      const row: DrawRow = {
        id: randomUUID(),
        category: request.category,
        number: pickNumber(),
        draw_date: date,
        new_year: newYearMark(userId, request.category, date),
        concept: request.concept,
      };
      insertDraw.run({ ...row, userId, requestId: request.requestId, drawnAt: now });
      return { status: "created", draw: toDraw(row), luckyItem: luckyItemOf(userId, date) };
    },
  );

  const choose = db.transaction(
    (tokenHash: Buffer, drawId: string, request: ChoiceRequest, now: number): ChoiceResult => {
      const target = selectChoice.get(drawId, tokenHash);
      if (!target) return { status: "not-found" };

      const slots = selectSlots.all(target.user_id);
      if (target.choice !== null) {
        if (target.choice !== request.choice) return { status: "already-chosen" };
        return { status: "chosen", slot: slots.find((item) => item.draw_id === drawId)?.slot };
      }

      let slot: number | undefined;
      if (request.choice === "keep") {
        slot = firstEmptySlot(slots.map((item) => item.slot));
        if (slot === undefined) {
          if (!request.replaceDrawId) return { status: "keep-full" };
          slot = slots.find((item) => item.draw_id === request.replaceDrawId)?.slot;
          if (slot === undefined) return { status: "keep-changed" };
          deleteKeep.run(target.user_id, slot);
        }
        insertKeep.run(target.user_id, slot, drawId, now);
      }
      updateChoice.run(request.choice, now, drawId);
      return { status: "chosen", slot };
    },
  );

  function collection(tokenHash: Buffer): CollectionResponse {
    const items = new Map<string, CollectedFortune>();
    for (const { category, number, concept, month, count } of selectCollection.all(tokenHash)) {
      const key = `${category}-${number}`;
      const { grade, text } = fortuneOf({ category, number });
      let item = items.get(key);
      if (!item) {
        item = { category, number, grade, summary: {}, counts: {} };
        items.set(key, item);
      }
      item.summary[concept] ??= linesOf(text[concept]);
      item.counts[month] = (item.counts[month] ?? 0) + count;
    }
    return { items: [...items.values()] };
  }

  return {
    collection,
    stats: (now: number) => stats.read(kstDate(now)),
    choose: (tokenHash: Buffer, drawId: string, request: ChoiceRequest, now: number): ChoiceResult =>
      choose.immediate(tokenHash, drawId, request, now),
    keeps: (tokenHash: Buffer): KeepsResponse => ({
      max: KEEP_SLOTS,
      items: selectKeeps.all(tokenHash).map((row) => ({ slot: row.slot, draw: toDraw(row) })),
    }),
    tied: (now: number): TiedResponse => ({
      items: selectTied.all(TIED_LIMIT).map((row) => {
        const { grade, text } = fortuneOf(row);
        return { id: row.id, category: row.category, grade, text: text[row.concept] };
      }),
      weeklyCount: countTied.get(now - WEEK_MS)?.count ?? 0,
    }),
    drawnCategories: (tokenHash: Buffer, now: number): Category[] =>
      selectDrawnCategories.all(tokenHash, kstDate(now)).map((row) => row.category),
    luckyItem: (tokenHash: Buffer, now: number): LuckyItem | undefined => {
      const user = selectUser.get(tokenHash);
      return user && luckyItemOf(user.user_id, kstDate(now));
    },
    draw: (tokenHash: Buffer, request: DrawRequest, now: number): DrawResult => {
      const result = draw.immediate(tokenHash, request, now);
      if (result.status === "created") stats.add(result.draw.drawDate);
      return result;
    },
  };
}

/** 도감에 보여줄 한 줄. 꽃말 콘셉트는 꽃 이름과 꽃말을 함께 적는다. */
function linesOf(text: LocalizedText): Partial<Record<Language, string>> {
  const lines: Partial<Record<Language, string>> = {};
  for (const [language, { summary, meaning }] of Object.entries(text)) {
    lines[language as Language] = meaning ? `${summary}, ${meaning}` : summary;
  }
  return lines;
}

function firstEmptySlot(used: readonly number[]): number | undefined {
  for (let slot = 1; slot <= KEEP_SLOTS; slot++) {
    if (!used.includes(slot)) return slot;
  }
  return undefined;
}
