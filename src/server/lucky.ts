const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 그날의 행운 아이템. 사람과 날짜로 계산해서 저장하지 않는다.
 * 날마다 목록의 다음 것으로 넘어가므로, 목록을 한 바퀴 돌기 전에는 같은 것이 다시 나오지 않는다.
 */
export function pickLuckyItem<T>(items: readonly T[], userId: number, date: string): T {
  const day = Date.parse(date) / DAY_MS;
  return items[(userId + day) % items.length]!;
}
