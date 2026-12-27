import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import Database from "better-sqlite3";

export type Db = Database.Database;

export function openDb(path: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  return db;
}

/** 적용한 마지막 마이그레이션 번호. 새 DB면 0이다. */
export function schemaVersion(db: Db): number {
  return db.pragma("user_version", { simple: true }) as number;
}

/** 아직 적용하지 않은 NNN_이름.sql을 번호 순서로 돌려준다. */
export function pendingMigrations(db: Db, dir: string): { file: string; version: number }[] {
  const current = schemaVersion(db);
  return readdirSync(dir)
    .filter((file) => /^\d{3}_.+\.sql$/.test(file))
    .map((file) => ({ file, version: Number(file.slice(0, 3)) }))
    .filter(({ version }) => version > current)
    .sort((a, b) => a.version - b.version);
}

export function migrate(db: Db, dir: string): void {
  for (const { file, version } of pendingMigrations(db, dir)) {
    db.transaction(() => {
      db.exec(readFileSync(join(dir, file), "utf8"));
      db.pragma(`user_version = ${version}`);
    })();
  }
}
