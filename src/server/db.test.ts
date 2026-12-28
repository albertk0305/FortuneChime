import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { migrate, openDb } from "./db.ts";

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
    expect(second.pragma("user_version", { simple: true })).toBe(2);
    expect(second.pragma("journal_mode", { simple: true })).toBe("wal");
    expect(second.prepare("SELECT count(*) AS n FROM users").get()).toEqual({ n: 1 });
    second.close();
  } finally {
    rmSync(dir, { recursive: true });
  }
});
