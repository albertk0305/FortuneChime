# 나스에서는 빌드하지 않는다. GitHub Actions가 만든 이미지를 받아 실행만 한다.

FROM --platform=$BUILDPLATFORM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# better-sqlite3에는 플랫폼별 파일이 모두 들어 있어 빌드하는 컴퓨터에서 설치해도 된다.
FROM --platform=$BUILDPLATFORM node:24-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# 여기서는 RUN을 쓰지 않는다. 파일만 복사하면 ARM 이미지를 에뮬레이션 없이 만들 수 있다.
FROM node:24-slim
LABEL org.opencontainers.image.source=https://github.com/albertk0305/FortuneChime
WORKDIR /app
ENV NODE_ENV=production DB_PATH=/data/fortune.db BACKUP_DIR=/backup PORT=3000
COPY package.json ./
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY src/server ./src/server
COPY src/shared ./src/shared
COPY content ./content
COPY migrations ./migrations
USER node
EXPOSE 3000
HEALTHCHECK --interval=60s --timeout=10s --start-period=30s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "src/server/main.ts"]
