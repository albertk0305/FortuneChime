const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 한국 시간 날짜를 YYYY-MM-DD로 돌려준다. */
export function kstDate(now: number): string {
  return new Date(now + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** now보다 뒤에 오는 첫 한국 시간 자정. */
export function nextKstMidnight(now: number): number {
  return (Math.floor((now + KST_OFFSET_MS) / DAY_MS) + 1) * DAY_MS - KST_OFFSET_MS;
}

/** 지난주 월요일과 일요일. */
export function lastWeek(date: string): { start: string; end: string } {
  const day = Date.parse(date);
  const sinceMonday = (new Date(day).getUTCDay() + 6) % 7;
  const at = (offset: number) => new Date(day + offset * DAY_MS).toISOString().slice(0, 10);
  return { start: at(-sinceMonday - 7), end: at(-sinceMonday - 1) };
}
