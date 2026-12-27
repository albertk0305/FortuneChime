import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import Database from "better-sqlite3";

export type Db = Database.Database;

export function openDb(path: string, migrationsDir: string): Db {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db, migrationsDir);
  return db;
}

/** 아직 적용하지 않은 NNN_이름.sql을 번호 순서로 실행한다. 적용한 번호는 user_version에 남는다. */
function migrate(db: Db, dir: string): void {
  const current = db.pragma("user_version", { simple: true }) as number;
  const pending = readdirSync(dir)
    .filter((file) => /^\d{3}_.+\.sql$/.test(file))
    .map((file) => ({ file, version: Number(file.slice(0, 3)) }))
    .filter(({ version }) => version > current)
    .sort((a, b) => a.version - b.version);

  for (const { file, version } of pending) {
    db.transaction(() => {
      db.exec(readFileSync(join(dir, file), "utf8"));
      db.pragma(`user_version = ${version}`);
    })();
  }
}
