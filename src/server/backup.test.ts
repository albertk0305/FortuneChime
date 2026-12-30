import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { backupBeforeMigration, runBackup } from "./backup.ts";
import { type Db, migrate, openDb } from "./db.ts";

const HOUR_MS = 60 * 60 * 1000;
let dir: string;
let db: Db;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "fc-backup-"));
  db = openDb(join(dir, "fortune.db"));
  migrate(db, "migrations");
  db.prepare("INSERT INTO users (created_at) VALUES (1)").run();
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true });
});

it("백업 파일 하나로 기록을 되살릴 수 있다", async () => {
  const backups = join(dir, "backup");
  await runBackup(db, backups, Date.parse("2027-01-01T00:00:00+09:00"));
  expect(readdirSync(backups)).toEqual(["fortune-20270101-000000.db"]);

  const restored = openDb(join(backups, "fortune-20270101-000000.db"));
  migrate(restored, "migrations");
  expect(restored.prepare("SELECT count(*) AS n FROM users").get()).toEqual({ n: 1 });
  restored.close();
});

it("최근 28개만 남긴다", async () => {
  const backups = join(dir, "backup");
  const start = Date.parse("2027-01-01T00:00:00+09:00");
  for (let i = 0; i < 30; i++) await runBackup(db, backups, start + i * 6 * HOUR_MS);
  const files = readdirSync(backups).sort();
  expect(files).toHaveLength(28);
  expect(files[0]).toBe("fortune-20270101-120000.db");
});

it("백업에 실패하면 이전 백업을 지우지 않는다", async () => {
  const backups = join(dir, "backup");
  mkdirSync(backups);
  for (let i = 10; i < 40; i++) writeFileSync(join(backups, `fortune-20261201-0000${i}.db`), "");
  const closed = openDb(join(dir, "other.db"));
  closed.close();
  await expect(runBackup(closed, backups, Date.now())).rejects.toThrow();
  expect(readdirSync(backups)).toHaveLength(30);
});

it("DB 구조를 바꾸기 전에 따로 백업한다", async () => {
  const backups = join(dir, "backup");
  await backupBeforeMigration(db, backups, "migrations");
  const next = join(dir, "migrations");
  mkdirSync(next);
  writeFileSync(join(next, "999_next.sql"), "CREATE TABLE next (id INTEGER) STRICT;");
  await backupBeforeMigration(db, backups, next);
  expect(readdirSync(backups)).toEqual(["before-migration-from-5.db"]);
});

it("구조를 바꾸기 전의 백업은 30일 뒤에 지운다", async () => {
  const backups = join(dir, "backup");
  mkdirSync(backups);
  const file = join(backups, "before-migration-from-4.db");
  writeFileSync(file, "");
  const day = 24 * HOUR_MS;
  await runBackup(db, backups, Date.now() + 29 * day);
  expect(readdirSync(backups)).toContain("before-migration-from-4.db");
  await runBackup(db, backups, Date.now() + 31 * day);
  expect(readdirSync(backups)).not.toContain("before-migration-from-4.db");
});
