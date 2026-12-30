import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import Database from "better-sqlite3";
import { type Db, pendingMigrations, schemaVersion } from "./db.ts";

const INTERVAL_MS = 6 * 60 * 60 * 1000;
const RETRY_MS = 10 * 60 * 1000;
const KEEP_FILES = 28;
const MIGRATION_FILE = /^before-migration-from-\d+\.db$/;
/** 구조를 바꾸기 전의 백업을 두는 기간. 탈퇴한 사람의 기록이 백업에 계속 남지 않게 한다. */
const MIGRATION_BACKUP_MS = 30 * 24 * 60 * 60 * 1000;
const REGULAR_FILE = /^fortune-\d{8}-\d{6}\.db$/;

/** 임시 파일에 백업하고, 검사를 통과했을 때만 제 이름을 준다. */
async function writeBackup(db: Db, dir: string, name: string): Promise<void> {
  mkdirSync(dir, { recursive: true });
  const target = join(dir, name);
  const temporary = `${target}.tmp`;
  try {
    await db.backup(temporary);
    const copy = new Database(temporary);
    try {
      // WAL 표시를 지워 백업이 파일 하나로 끝나게 한다.
      copy.pragma("journal_mode = DELETE");
      const result = copy.pragma("integrity_check", { simple: true });
      if (result !== "ok") throw new Error(`백업 검사 실패: ${result}`);
    } finally {
      copy.close();
    }
    renameSync(temporary, target);
  } finally {
    rmSync(temporary, { force: true });
  }
}

/** 정기 백업 파일. 이름이 날짜라서 오래된 것부터 정렬된다. */
function regularBackups(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => REGULAR_FILE.test(file))
    .sort();
}

/** 백업 하나를 만들고 최근 28개만 남긴다. 실패하면 이전 백업을 지우지 않는다. */
export async function runBackup(db: Db, dir: string, now: number): Promise<void> {
  const kst = new Date(now + 9 * 60 * 60 * 1000).toISOString();
  const stamp = kst.slice(0, 19).replaceAll(/[-:]/g, "").replace("T", "-");
  await writeBackup(db, dir, `fortune-${stamp}.db`);
  for (const file of regularBackups(dir).slice(0, -KEEP_FILES)) rmSync(join(dir, file));
  for (const file of readdirSync(dir).filter((name) => MIGRATION_FILE.test(name))) {
    const path = join(dir, file);
    if (statSync(path).mtimeMs < now - MIGRATION_BACKUP_MS) rmSync(path);
  }
}

/**
 * DB 구조를 바꾸기 전의 백업. 28개에 넣지 않고 버전마다 하나만 둔다.
 * 구조 변경이 실패해 앱이 계속 다시 켜져도 정기 백업이 밀려나지 않는다.
 */
export async function backupBeforeMigration(db: Db, dir: string, migrationsDir: string) {
  const version = schemaVersion(db);
  if (version === 0 || pendingMigrations(db, migrationsDir).length === 0) return;
  await writeBackup(db, dir, `before-migration-from-${version}.db`);
}

/** 마지막 백업에서 6시간이 지날 때마다 백업한다. 앱을 다시 켜도 간격이 유지된다. */
export function startBackups(db: Db, dir: string): () => void {
  let timer: NodeJS.Timeout;
  let stopped = false;

  const schedule = (delay: number) => {
    if (!stopped) timer = setTimeout(() => void run(), delay);
  };
  const run = async () => {
    try {
      await runBackup(db, dir, Date.now());
      schedule(INTERVAL_MS);
    } catch (error) {
      console.error("백업에 실패했습니다.", error);
      schedule(RETRY_MS);
    }
  };

  const latest = regularBackups(dir).at(-1);
  const elapsed = latest ? Date.now() - statSync(join(dir, latest)).mtimeMs : INTERVAL_MS;
  schedule(Math.min(Math.max(INTERVAL_MS - elapsed, 0), INTERVAL_MS));

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
