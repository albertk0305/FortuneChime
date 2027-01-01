// 꼭 필요한 그림 중 빠진 것을 알려준다. 그림이 덜 되어도 임시 그림으로 공개하므로 실패로 처리하지 않는다.
import { existsSync, readdirSync } from "node:fs";

const REQUIRED = [
  "mascot-default",
  "mascot-happy",
  "mascot-comfort",
  "mascot-surprised",
  "tube",
  "stick",
  "paper",
  "frame-newyear",
  "knot",
  "rope",
  "bg-main",
  "bg-tie",
];

const dir = "src/web/art";
const files = existsSync(dir) ? readdirSync(dir) : [];
const found = new Set(
  files.filter((file) => /\.(png|webp|avif)$/.test(file)).map((file) => file.replace(/\.\w+$/, "")),
);
const missing = REQUIRED.filter((name) => !found.has(name));

if (missing.length === 0) {
  console.log("필요한 그림이 모두 있습니다.");
} else {
  // GitHub Actions 화면에 경고로 표시된다.
  console.log(`::warning::임시 그림으로 나가는 것 ${missing.length}개: ${missing.join(", ")}`);
}
