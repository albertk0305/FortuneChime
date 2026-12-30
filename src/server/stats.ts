import type { Stats } from "../shared/api.ts";
import { CATEGORIES, type Category } from "../shared/fortune.ts";
import type { Db } from "./db.ts";
import { lastWeek } from "./kst.ts";

/**
 * 모두가 뽑은 수. 메인을 열 때마다 나가므로 매번 세지 않고 메모리에 둔다.
 * 오늘의 수는 날이 바뀌거나 서버를 켰을 때만 DB에서 세고, 그 뒤로는 뽑을 때마다 더한다.
 */
export function createStats(db: Db) {
  const countByDate = db.prepare<[string], { count: number }>(
    "SELECT count(*) AS count FROM draws WHERE draw_date = ?",
  );
  const countByCategory = db.prepare<[string, string], { category: Category; count: number }>(
    `SELECT category, count(*) AS count FROM draws
     WHERE draw_date BETWEEN ? AND ? GROUP BY category`,
  );

  let cached: { date: string; today: number; topCategory: Category | undefined } | undefined;

  function load(date: string) {
    if (cached?.date === date) return cached;
    const { start, end } = lastWeek(date);
    const counts = new Map(countByCategory.all(start, end).map((row) => [row.category, row.count]));
    const most = Math.max(...counts.values());
    cached = {
      date,
      today: countByDate.get(date)?.count ?? 0,
      // 수가 같으면 화면에 나오는 순서로 앞선 것을 고른다.
      topCategory: CATEGORIES.find((category) => counts.get(category) === most),
    };
    return cached;
  }

  return {
    /** 새 운세를 저장한 직후에 부른다. */
    add(date: string): void {
      // 세어 둔 날과 다르면 다음에 읽을 때 DB에서 새로 센다.
      if (cached?.date === date) cached.today += 1;
    },
    /** 기록이 지워지거나 합쳐졌을 때 부른다. 다음에 읽을 때 DB에서 새로 센다. */
    reset(): void {
      cached = undefined;
    },
    read(date: string): Stats {
      const { today, topCategory } = load(date);
      return { today, lastWeekTopCategory: topCategory };
    },
  };
}
