import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { migrate, openDb } from "./db.ts";

it("콘셉트를 저장하기 전에 뽑은 운세는 속담과 격언이 된다", () => {
  const db = openDb(":memory:");
  for (const file of ["001_init.sql", "002_draws_date.sql"]) {
    db.exec(readFileSync(join("migrations", file), "utf8"));
  }
  db.pragma("user_version = 2");
  db.exec(`INSERT INTO users (created_at) VALUES (1);
    INSERT INTO draws (id, user_id, request_id, category, number, draw_date, drawn_at)
    VALUES ('a', 1, 'r', 'love', 7, '2026-12-29', 1)`);
  migrate(db, "migrations");
  expect(db.prepare("SELECT id, number, concept FROM draws").all()).toEqual([
    { id: "a", number: 7, concept: "proverb" },
  ]);
});

it("차 콘셉트를 더해도 그 전에 뽑은 운세의 콘셉트와 보관함이 그대로 남는다", () => {
  const db = openDb(":memory:");
  for (const file of ["001_init.sql", "002_draws_date.sql", "003_draws_concept.sql"]) {
    db.exec(readFileSync(join("migrations", file), "utf8"));
  }
  db.pragma("user_version = 3");
  db.exec(`INSERT INTO users (created_at) VALUES (1);
    INSERT INTO draws (id, user_id, request_id, category, number, draw_date, drawn_at, concept)
    VALUES ('a', 1, 'r1', 'love', 7, '2026-12-29', 1, 'flower'),
           ('b', 1, 'r2', 'work', 8, '2026-12-29', 1, 'proverb');
    INSERT INTO keeps VALUES (1, 1, 'a', 1)`);
  migrate(db, "migrations");
  expect(db.prepare("SELECT id, concept FROM draws ORDER BY id").all()).toEqual([
    { id: "a", concept: "flower" },
    { id: "b", concept: "proverb" },
  ]);
  expect(db.prepare("SELECT draw_id FROM keeps").all()).toEqual([{ draw_id: "a" }]);
  const change = (concept: string) =>
    db.prepare("UPDATE draws SET concept = ? WHERE id = 'b'").run(concept);
  expect(change("tea").changes).toBe(1);
  expect(() => change("star")).toThrow("CHECK");
});

it("다시 열어도 마이그레이션을 두 번 실행하지 않고 기록이 남는다", () => {
  const dir = mkdtempSync(join(tmpdir(), "fc-db-"));
  try {
    const path = join(dir, "nested", "fortune.db");
    const first = openDb(path);
    migrate(first, "migrations");
    first.prepare("INSERT INTO users (created_at) VALUES (1)").run();
    first.close();

    const second = openDb(path);
    migrate(second, "migrations");
    expect(second.pragma("user_version", { simple: true })).toBe(5);
    expect(second.pragma("journal_mode", { simple: true })).toBe("wal");
    expect(second.prepare("SELECT count(*) AS n FROM users").get()).toEqual({ n: 1 });
    second.close();
  } finally {
    rmSync(dir, { recursive: true });
  }
});
