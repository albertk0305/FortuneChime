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
    NEW_YEAR_START: z.iso.date().default("2027-01-01"),
    NEW_YEAR_END: z.iso.date().default("2027-02-28"),
  })
  .refine((env) => env.PUBLIC_ORIGIN !== undefined || !env.COOKIE_SECURE, {
    path: ["PUBLIC_ORIGIN"],
    message: "COOKIE_SECURE=true이면 PUBLIC_ORIGIN이 필요하다",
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
    /** 새해 첫 운세 기간. 한국 시간 날짜이고 양 끝을 포함한다. */
    newYear: { start: values.NEW_YEAR_START, end: values.NEW_YEAR_END },
  };
}

export type Config = ReturnType<typeof loadConfig>;
