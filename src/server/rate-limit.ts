import { isIPv6 } from "node:net";
import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context } from "hono";

/** 정해진 시간마다 0부터 다시 세는 요청 제한. 기록은 메모리에만 있다. */
export function createRateLimiter(limit: number, windowMs: number) {
  let windowStart = 0;
  const counts = new Map<string, number>();

  return {
    /** 한 번 세고, 한도를 넘었으면 몇 초 뒤에 다시 오면 되는지 돌려준다. */
    hit(key: string, now: number): number | undefined {
      const currentWindow = Math.floor(now / windowMs) * windowMs;
      if (currentWindow !== windowStart) {
        windowStart = currentWindow;
        counts.clear();
      }
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return count > limit ? Math.ceil((windowStart + windowMs - now) / 1000) : undefined;
    },
  };
}

/** 터널이 알려준 방문자 IP. 터널 없이 접속하면 연결된 주소를 쓴다. */
export function clientIp(c: Context): string | undefined {
  const ip = c.req.header("CF-Connecting-IP") ?? socketAddress(c);
  return ip === undefined ? undefined : groupIp(ip);
}

function socketAddress(c: Context): string | undefined {
  try {
    return getConnInfo(c).remote.address;
  } catch {
    // 테스트처럼 실제 연결 없이 부른 경우
    return undefined;
  }
}

/** 한 집에서 IPv6 주소를 여러 개 쓰므로 앞 64비트가 같으면 하나로 센다. */
export function groupIp(ip: string): string {
  if (!isIPv6(ip)) return ip;
  if (ip.toLowerCase().startsWith("::ffff:") && ip.includes(".")) return ip.slice(7);
  const [head = "", tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? 0 : 8 - left.length - right.length;
  const groups = [...left, ...Array<string>(Math.max(zeros, 0)).fill("0"), ...right];
  return groups
    .slice(0, 4)
    .map((group) => Number.parseInt(group, 16).toString(16))
    .join(":");
}
