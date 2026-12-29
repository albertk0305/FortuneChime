// 시험용으로 켠 서버에 방문자를 점점 늘려 보내고, 어디까지 버티는지 잰다.
// 사용법: npm run load-test -- http://나스IP:8080
// 가짜 뽑기 기록이 DB에 남으므로 공개한 서버에는 쓰지 않는다.
import { randomBytes, randomUUID } from "node:crypto";
import { isIPv4 } from "node:net";
import { parseArgs } from "node:util";

/** 1초에 새로 들어오는 방문자 수. 한 명이 요청 5개를 보낸다. */
const STEPS = [2, 5, 10, 20, 40, 80, 160];
const REQUESTS_PER_VISIT = 5;
const STEP_SECONDS = 10;
/** 이보다 느리거나 실패가 나오면 버티지 못한 것으로 본다. */
const MAX_P95_MS = 500;
const TIMEOUT_MS = 10_000;

interface Sample {
  ms: number;
  ok: boolean;
}

const { positionals } = parseArgs({ allowPositionals: true });
const target = parseTarget(positionals[0]);

function parseTarget(value: string | undefined): string {
  const url = value === undefined ? null : URL.parse(value);
  const isLocal =
    url !== null && (url.hostname === "localhost" || (isIPv4(url.hostname) && isPrivate(url.hostname)));
  if (!url || !isLocal) {
    console.error("집 안의 시험용 서버 주소를 적어주세요. 예: npm run load-test -- http://192.168.0.10:8080");
    process.exit(1);
  }
  return url.origin;
}

function isPrivate(ip: string): boolean {
  return /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}

/** 방문자 한 명이 뽑고 묶은 뒤 묶는 곳과 보관함을 본다. */
async function visit(samples: Sample[]): Promise<void> {
  const headers = {
    Cookie: `fc_token=${randomBytes(32).toString("base64url")}`,
    Origin: target,
    "Content-Type": "application/json",
    // 서버는 IP마다 뽑기 횟수를 제한한다. 서로 다른 집에서 온 것처럼 보낸다.
    "CF-Connecting-IP": `10.${randomBytes(3).join(".")}`,
  };

  async function send(path: string, body?: unknown): Promise<any> {
    const start = performance.now();
    let ok = false;
    try {
      const response = await fetch(target + path, {
        method: body ? "POST" : "GET",
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const json = await response.json();
      ok = response.ok;
      return json;
    } catch {
      return undefined;
    } finally {
      samples.push({ ms: performance.now() - start, ok });
    }
  }

  await send("/api/state");
  const drawn = await send("/api/draws", {
    category: "general",
    requestId: randomUUID(),
    concept: "proverb",
  });
  if (drawn?.draw) await send(`/api/draws/${drawn.draw.id}/choice`, { choice: "tie" });
  await send("/api/tied");
  await send("/api/keeps");
}

async function runStep(visitsPerSecond: number): Promise<Sample[]> {
  const samples: Sample[] = [];
  const visits: Promise<void>[] = [];
  const start = performance.now();
  for (let i = 0; i < visitsPerSecond * STEP_SECONDS; i++) {
    // 앞 요청이 늦어져도 정한 속도로 계속 들어온다.
    const wait = start + (i * 1000) / visitsPerSecond - performance.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    visits.push(visit(samples));
  }
  await Promise.all(visits);
  return samples;
}

function percentile(samples: Sample[], ratio: number): number {
  const sorted = samples.map((sample) => sample.ms).sort((a, b) => a - b);
  return sorted[Math.min(Math.floor(sorted.length * ratio), sorted.length - 1)] ?? 0;
}

const health = await fetch(`${target}/api/health`, { signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => null);
if (!health?.ok) {
  console.error(`${target}에 연결할 수 없습니다.`);
  process.exit(1);
}

console.log(`${target}에 단계마다 ${STEP_SECONDS}초씩 보냅니다.\n`);
let passed = 0;
for (const visitsPerSecond of STEPS) {
  const samples = await runStep(visitsPerSecond);
  const failed = samples.filter((sample) => !sample.ok).length;
  const p95 = percentile(samples, 0.95);
  const requestsPerSecond = visitsPerSecond * REQUESTS_PER_VISIT;
  const good = failed === 0 && p95 <= MAX_P95_MS;
  console.log(
    `${good ? "통과" : "한계"}  초당 요청 ${requestsPerSecond}개 (방문자 ${visitsPerSecond}명)` +
      `  보통 ${percentile(samples, 0.5).toFixed(0)}ms  느린 5% ${p95.toFixed(0)}ms  실패 ${failed}개`,
  );
  if (!good) break;
  passed = requestsPerSecond;
}

console.log(
  passed === 0
    ? "\n가장 낮은 단계도 버티지 못했습니다."
    : `\n초당 요청 ${passed}개까지 버텼습니다. MAX_REQUESTS_PER_SECOND는 여유를 두고 ${Math.floor(passed * 0.7)}을 권합니다.`,
);
