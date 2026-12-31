const DAY_MS = 24 * 60 * 60 * 1000;

/** 씨앗이 같으면 늘 같은 순서로 0 이상 1 미만의 수를 돌려준다(mulberry32). */
function seededRandom(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * 그날의 행운 아이템. 쿠키 토큰의 해시(로그인했으면 계정의 씨앗)와 날짜로 계산해서 저장하지 않는다. 아직 뽑지 않은 사람에게도 줄 수 있다.
 * 같은 날 로그인 상태가 바뀌어도 아이템이 그대로이도록, 처음 본 것을 app.ts가 쿠키에 적어 자정까지 쓴다.
 * 사람마다 다르게 섞은 순서로 날마다 하나씩 넘어가므로, 목록을 한 바퀴 돌기 전에는 같은 것이 다시 나오지 않는다.
 */
export function pickLuckyItem<T>(items: readonly T[], seed: Buffer, date: string): T {
  const random = seededRandom(seed.readInt32BE());
  const order = [...items];
  for (let last = order.length - 1; last > 0; last--) {
    const picked = Math.floor(random() * (last + 1));
    [order[last], order[picked]] = [order[picked]!, order[last]!];
  }
  const day = Date.parse(date) / DAY_MS;
  return order[day % order.length]!;
}
