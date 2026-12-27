import { useState } from "react";

/** 화면에 들어올 때 정한 자리를 유지한다. 언어를 바꿔도 같은 순서의 대사가 나온다. */
export function useRandomPick(): <T>(items: readonly T[]) => T {
  const [ratio] = useState(Math.random);
  return (items) => items[Math.floor(ratio * items.length)]!;
}
