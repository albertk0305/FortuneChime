import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { startGuestCleanup } from "./accounts.ts";
import { createApp } from "./app.ts";
import { backupBeforeMigration, startBackups } from "./backup.ts";
import { loadConfig } from "./config.ts";
import { loadFortunes, loadLuckyItems } from "./content.ts";
import { migrate, openDb } from "./db.ts";
import { createGoogle, createKakao } from "./login-services.ts";

const fromRoot = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

const config = loadConfig(process.env);
const fortunes = loadFortunes(fromRoot("content/fortunes"), config.languages);
const luckyItems = loadLuckyItems(fromRoot("content/lucky-items.json"), config.languages);
const migrationsDir = fromRoot("migrations");
const db = openDb(config.dbPath);
await backupBeforeMigration(db, config.backupDir, migrationsDir);
migrate(db, migrationsDir);
const stopBackups = startBackups(db, config.backupDir);
const stopGuestCleanup = startGuestCleanup(db);
const callbackUrl = (provider: string) => `${config.publicOrigin}/api/auth/${provider}/callback`;
const logins = {
  kakao: config.kakao && createKakao(config.kakao, callbackUrl("kakao")),
  google: config.google && createGoogle(config.google, callbackUrl("google")),
};
const app = createApp({ config, db, fortunes, luckyItems, logins });

// 개발할 때는 Vite가 화면을 내보내므로 빌드한 파일이 없어도 된다.
const webDir = fromRoot("dist/web");
if (existsSync(webDir)) {
  app.use(
    "/*",
    serveStatic({
      root: webDir,
      onFound: (path, c) => {
        // assets의 파일 이름에는 해시가 붙어 있어 내용이 바뀌면 이름도 바뀐다.
        const hashed = /[\\/]assets[\\/]/.test(path);
        c.header("Cache-Control", hashed ? "public, max-age=31536000, immutable" : "no-cache");
      },
    }),
  );
}

const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`서버 준비 완료: http://localhost:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    stopBackups();
    stopGuestCleanup();
    server.close(() => {
      db.close();
      process.exit(0);
    });
    if ("closeIdleConnections" in server) server.closeIdleConnections();
  });
}
