import { randomUUID } from "node:crypto";
import type { Draw, DrawRequest } from "../shared/api.ts";
import type { Category } from "../shared/fortune.ts";
import type { Config } from "./config.ts";
import type { Fortunes } from "./content.ts";
import type { Db } from "./db.ts";
import { kstDate } from "./kst.ts";

interface DrawRow {
  id: string;
  category: Category;
  number: number;
  draw_date: string;
  new_year: number | null;
}

export type DrawResult =
  | { status: "created" | "repeated"; draw: Draw }
  | { status: "already-drawn" };

interface Dependencies {
  db: Db;
  fortunes: Fortunes;
  newYear: Config["newYear"];
  /** 1~20 중 하나를 같은 확률로 돌려준다. */
  pickNumber: () => number;
}

export function createDrawStore({ db, fortunes, newYear, pickNumber }: Dependencies) {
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
    `SELECT id, category, number, draw_date, new_year FROM draws
     WHERE user_id = ? AND request_id = ?`,
  );
  const selectByDate = db.prepare<[number | bigint, Category, string]>(
    "SELECT 1 FROM draws WHERE user_id = ? AND category = ? AND draw_date = ?",
  );
  const selectByNewYear = db.prepare<[number | bigint, Category, number]>(
    "SELECT 1 FROM draws WHERE user_id = ? AND category = ? AND new_year = ?",
  );
  const insertDraw = db.prepare(
    `INSERT INTO draws (id, user_id, request_id, category, number, draw_date, drawn_at, new_year)
     VALUES (@id, @userId, @requestId, @category, @number, @draw_date, @drawnAt, @new_year)`,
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

  function toDraw(row: DrawRow): Draw {
    const fortune = fortunes[row.category].get(row.number);
    if (!fortune) throw new Error(`문구가 없습니다: ${row.category} ${row.number}번`);
    return {
      id: row.id,
      category: row.category,
      number: row.number,
      grade: fortune.grade,
      text: fortune.text,
      drawDate: row.draw_date,
      newYear: row.new_year !== null,
    };
  }

  const draw = db.transaction(
    (tokenHash: Buffer, request: DrawRequest, now: number): DrawResult => {
      const userId = findOrCreateUser(tokenHash, now);

      // 응답이 끊겨 다시 보낸 요청. 그사이 자정이 지났어도 처음 결과를 돌려준다.
      const repeated = selectByRequest.get(userId, request.requestId);
      if (repeated) return { status: "repeated", draw: toDraw(repeated) };

      const date = kstDate(now);
      if (selectByDate.get(userId, request.category, date)) return { status: "already-drawn" };

      const row: DrawRow = {
        id: randomUUID(),
        category: request.category,
        number: pickNumber(),
        draw_date: date,
        new_year: newYearMark(userId, request.category, date),
      };
      insertDraw.run({ ...row, userId, requestId: request.requestId, drawnAt: now });
      return { status: "created", draw: toDraw(row) };
    },
  );

  return {
    drawnCategories: (tokenHash: Buffer, now: number): Category[] =>
      selectDrawnCategories.all(tokenHash, kstDate(now)).map((row) => row.category),
    draw: (tokenHash: Buffer, request: DrawRequest, now: number): DrawResult =>
      draw.immediate(tokenHash, request, now),
  };
}
