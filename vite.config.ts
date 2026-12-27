import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const webRoot = "src/web";

export default defineConfig({
  root: webRoot,
  plugins: [react()],
  build: {
    outDir: "../../dist/web",
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    // Host 헤더를 그대로 넘겨야 서버의 Origin 검사가 개발 주소로 통과한다.
    // "/api"로만 적으면 화면 코드인 api.ts까지 서버로 넘어간다.
    proxy: { "^/api/": { target: "http://127.0.0.1:3000", changeOrigin: false } },
  },
  test: {
    root: ".",
    include: ["src/**/*.test.ts"],
  },
});
