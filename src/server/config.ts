import { z } from "zod";
import { LANGUAGES } from "../shared/fortune.ts";

const flag = z.enum(["true", "false"]).transform((value) => value === "true");

const envSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DB_PATH: z.string().min(1).default("./data/fortune.db"),
    /** Origin 검사 기준. COOKIE_SECURE=false일 때만 비워 둘 수 있다. */
    PUBLIC_ORIGIN: z.url().optional(),
    COOKIE_SECURE: flag.default(true),
    LANGUAGES: z
      .string()
      .default("ko")
      .transform((value) => value.split(",").map((part) => part.trim()))
      .pipe(z.array(z.enum(LANGUAGES)).min(1)),
    BACKUP_DIR: z.string().min(1).default("./backup"),
    /** 서버 전체가 1초에 받는 API 요청 수. 부하 테스트로 정하기 전에는 비워 두고 제한하지 않는다. */
    MAX_REQUESTS_PER_SECOND: z.preprocess(
      // 환경 변수를 빈 값으로 두어도 정하지 않은 것으로 본다.
      (value) => (value === "" ? undefined : value),
      z.coerce.number().int().min(1).optional(),
    ),
    /** 카카오 로그인. 둘 다 비워 두면 로그인을 끈다. */
    KAKAO_REST_API_KEY: z.string().trim().optional(),
    KAKAO_CLIENT_SECRET: z.string().trim().optional(),
    NEW_YEAR_START: z.iso.date().default("2027-01-01"),
    NEW_YEAR_END: z.iso.date().default("2027-02-28"),
  })
  .refine((env) => env.PUBLIC_ORIGIN !== undefined || !env.COOKIE_SECURE, {
    path: ["PUBLIC_ORIGIN"],
    message: "COOKIE_SECURE=true이면 PUBLIC_ORIGIN이 필요하다",
  })
  .refine((env) => !env.KAKAO_REST_API_KEY === !env.KAKAO_CLIENT_SECRET, {
    path: ["KAKAO_CLIENT_SECRET"],
    message: "KAKAO_REST_API_KEY와 KAKAO_CLIENT_SECRET은 함께 적어야 한다",
  })
  .refine((env) => !env.KAKAO_REST_API_KEY || env.PUBLIC_ORIGIN !== undefined, {
    path: ["PUBLIC_ORIGIN"],
    message: "카카오 로그인을 켜려면 PUBLIC_ORIGIN이 필요하다",
  });

export function loadConfig(env: Record<string, string | undefined>) {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    throw new Error(`환경 변수가 올바르지 않습니다.\n${z.prettifyError(parsed.error)}`);
  }
  const values = parsed.data;
  return {
    port: values.PORT,
    dbPath: values.DB_PATH,
    publicOrigin: values.PUBLIC_ORIGIN && new URL(values.PUBLIC_ORIGIN).origin,
    cookieSecure: values.COOKIE_SECURE,
    languages: values.LANGUAGES,
    backupDir: values.BACKUP_DIR,
    maxRequestsPerSecond: values.MAX_REQUESTS_PER_SECOND,
    kakao:
      values.KAKAO_REST_API_KEY && values.KAKAO_CLIENT_SECRET
        ? { restApiKey: values.KAKAO_REST_API_KEY, clientSecret: values.KAKAO_CLIENT_SECRET }
        : undefined,
    /** 새해 첫 운세 기간. 한국 시간 날짜이고 양 끝을 포함한다. */
    newYear: { start: values.NEW_YEAR_START, end: values.NEW_YEAR_END },
  };
}

export type Config = ReturnType<typeof loadConfig>;
