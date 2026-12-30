import type { LoginProvider } from "../shared/api.ts";
import { KEEP_SLOTS } from "../shared/api.ts";
import type { Db } from "./db.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
/** 쿠키 유효기간과 같다. */
const GUEST_DAYS = 400;

type UserId = number | bigint;

export interface Account {
  provider: LoginProvider;
  luckySeed: Buffer;
}

export function createAccountStore(db: Db) {
  const selectUser = db.prepare<[Buffer], { user_id: number }>(
    "SELECT user_id FROM browsers WHERE token_hash = ?",
  );
  const selectAccount = db.prepare<[Buffer], Account>(
    `SELECT provider, lucky_seed AS luckySeed FROM logins
     WHERE user_id = (SELECT user_id FROM browsers WHERE token_hash = ?)`,
  );
  const selectLogin = db.prepare<[LoginProvider, string], { user_id: number }>(
    "SELECT user_id FROM logins WHERE provider = ? AND provider_id = ?",
  );
  const hasLogin = db.prepare<[UserId]>("SELECT 1 FROM logins WHERE user_id = ?");
  const insertUser = db.prepare<[number, number]>(
    "INSERT INTO users (created_at, last_seen_at) VALUES (?, ?)",
  );
  const insertBrowser = db.prepare<[Buffer, UserId, number]>(
    "INSERT INTO browsers (token_hash, user_id, created_at) VALUES (?, ?, ?)",
  );
  const insertLogin = db.prepare<[LoginProvider, string, UserId, Buffer, number]>(
    `INSERT INTO logins (provider, provider_id, user_id, lucky_seed, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  );
  const deleteBrowser = db.prepare<[Buffer]>("DELETE FROM browsers WHERE token_hash = ?");
  // 하루에 한 번만 쓴다. 메인을 열 때마다 DB에 쓰지 않기 위해서다.
  const updateSeen = db.prepare<[number, Buffer, number]>(
    `UPDATE users SET last_seen_at = ?
     WHERE id = (SELECT user_id FROM browsers WHERE token_hash = ?) AND last_seen_at < ?`,
  );
  const selectOldGuests = db.prepare<[number], { id: number }>(
    `SELECT id FROM users
     WHERE last_seen_at < ? AND NOT EXISTS (SELECT 1 FROM logins WHERE user_id = users.id)`,
  );

  /** 계정에 이미 있는 기록과 겹치는 비회원 기록의 조건. 같은 날 같은 종류는 하나만 둘 수 있다. */
  const overlapping = `user_id = @guest AND EXISTS (
    SELECT 1 FROM draws AS mine WHERE mine.user_id = @account
      AND ((mine.category = draws.category AND mine.draw_date = draws.draw_date)
        OR mine.request_id = draws.request_id))`;
  const merge = {
    deleteKeeps: db.prepare(
      `DELETE FROM keeps WHERE draw_id IN (SELECT id FROM draws WHERE ${overlapping})`,
    ),
    deleteDraws: db.prepare(`DELETE FROM draws WHERE ${overlapping}`),
    // 새해 첫 운세는 종류마다 하나뿐이다. 계정에 있으면 비회원 기록은 보통 운세가 된다.
    clearNewYear: db.prepare(
      `UPDATE draws SET new_year = NULL WHERE user_id = @guest AND EXISTS (
         SELECT 1 FROM draws AS mine WHERE mine.user_id = @account
           AND mine.category = draws.category AND mine.new_year = draws.new_year)`,
    ),
    moveDraws: db.prepare("UPDATE draws SET user_id = @account WHERE user_id = @guest"),
    selectKeeps: db.prepare<[UserId], { slot: number; draw_id: string; kept_at: number }>(
      "SELECT slot, draw_id, kept_at FROM keeps WHERE user_id = ? ORDER BY slot",
    ),
    insertKeep: db.prepare<[UserId, number, string, number]>(
      "INSERT INTO keeps (user_id, slot, draw_id, kept_at) VALUES (?, ?, ?, ?)",
    ),
  };

  const removeSteps = [
    "DELETE FROM keeps WHERE user_id = ?",
    "DELETE FROM draws WHERE user_id = ?",
    "DELETE FROM browsers WHERE user_id = ?",
    "DELETE FROM logins WHERE user_id = ?",
    "DELETE FROM users WHERE id = ?",
  ].map((sql) => db.prepare<[UserId]>(sql));

  function removeUser(userId: UserId): void {
    for (const step of removeSteps) step.run(userId);
  }

  /** 비회원 기록을 계정으로 옮긴다. 보관함은 빈칸만 채우고, 넘친 운세는 도감에만 남는다. */
  function mergeGuest(guest: UserId, account: UserId): void {
    const ids = { guest, account };
    merge.deleteKeeps.run(ids);
    merge.deleteDraws.run(ids);
    merge.clearNewYear.run(ids);
    const used = new Set(merge.selectKeeps.all(account).map((keep) => keep.slot));
    const free = Array.from({ length: KEEP_SLOTS }, (_, index) => index + 1).filter(
      (slot) => !used.has(slot),
    );
    const moving = merge.selectKeeps.all(guest);
    removeSteps[0]!.run(guest);
    merge.moveDraws.run(ids);
    moving.slice(0, free.length).forEach((keep, index) => {
      merge.insertKeep.run(account, free[index]!, keep.draw_id, keep.kept_at);
    });
    removeUser(guest);
  }

  const logIn = db.transaction(
    (
      provider: LoginProvider,
      providerId: string,
      tokenHash: Buffer,
      newTokenHash: Buffer,
      now: number,
    ): void => {
      const current = selectUser.get(tokenHash)?.user_id;
      const guest = current !== undefined && !hasLogin.get(current) ? current : undefined;
      let userId: UserId | undefined = selectLogin.get(provider, providerId)?.user_id;
      if (userId === undefined) {
        // 처음 로그인하면 지금까지의 비회원 기록이 그대로 계정의 기록이 된다.
        userId = guest ?? insertUser.run(now, now).lastInsertRowid;
        insertLogin.run(provider, providerId, userId, tokenHash, now);
      } else if (guest !== undefined) {
        mergeGuest(guest, userId);
      }
      // 로그인하기 전의 토큰을 아는 사람이 계정을 볼 수 없게 토큰을 바꾼다.
      deleteBrowser.run(tokenHash);
      insertBrowser.run(newTokenHash, userId, now);
    },
  );

  const withdraw = db.transaction(
    (provider: LoginProvider, providerId: string, tokenHash: Buffer): boolean => {
      const userId = selectLogin.get(provider, providerId)?.user_id;
      if (userId === undefined || userId !== selectUser.get(tokenHash)?.user_id) return false;
      removeUser(userId);
      return true;
    },
  );

  const removeOldGuests = db.transaction((now: number): number => {
    const guests = selectOldGuests.all(now - GUEST_DAYS * DAY_MS);
    for (const { id } of guests) removeUser(id);
    return guests.length;
  });

  return {
    find: (tokenHash: Buffer): Account | undefined => selectAccount.get(tokenHash),
    logIn: logIn.immediate,
    /** 이 브라우저만 로그아웃한다. 비회원의 토큰은 지우지 않는다. */
    logOut(tokenHash: Buffer): boolean {
      if (!selectAccount.get(tokenHash)) return false;
      deleteBrowser.run(tokenHash);
      return true;
    },
    /** 이 브라우저에 로그인한 계정이 맞는지 확인한다. */
    owns: (provider: LoginProvider, providerId: string, tokenHash: Buffer): boolean => {
      const userId = selectLogin.get(provider, providerId)?.user_id;
      return userId !== undefined && userId === selectUser.get(tokenHash)?.user_id;
    },
    /** 계정과 모든 기록을 지운다. 이 브라우저에 로그인한 계정이 아니면 지우지 않는다. */
    withdraw: withdraw.immediate,
    touch: (tokenHash: Buffer, now: number): void => {
      updateSeen.run(now, tokenHash, now - DAY_MS);
    },
    /** 400일 동안 오지 않은 비회원의 기록을 지운다. */
    removeOldGuests: removeOldGuests.immediate,
  };
}

/** 켤 때와 하루에 한 번 오래된 비회원 기록을 지운다. */
export function startGuestCleanup(db: Db): () => void {
  const store = createAccountStore(db);
  const run = () => {
    try {
      store.removeOldGuests(Date.now());
    } catch (error) {
      console.error("오래된 비회원 기록을 지우지 못했습니다.", error);
    }
  };
  run();
  const timer = setInterval(run, DAY_MS);
  return () => clearInterval(timer);
}
