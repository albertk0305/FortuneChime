import type { Grade } from "../../shared/fortune.ts";
import { wrapText } from "./wrap.ts";

export interface CardContent {
  grade: Grade;
  /** "종합 · 7번"처럼 종류와 번호 */
  kind: string;
  gradeName: string;
  summary: string;
  /** 꽃말 콘셉트에만 있다. summary에는 꽃 이름이 들어 있다. */
  meaning?: string;
  source?: string;
  detail: string;
  /** 결과 화면에서 공유할 때만 있다. */
  luckyItem?: string;
  date: string;
  /** 새해 첫 운세일 때만 있다. 금색 테두리도 함께 그린다. */
  newYear?: string;
  /** 카드 아래에 적는 서비스 주소 */
  site: string;
}

// 인스타그램 피드에서 잘리지 않는 가장 긴 비율(4:5).
const WIDTH = 1080;
const HEIGHT = 1350;
const PAPER = { x: 92, y: 84, width: 896, height: 1106 };
const TEXT_WIDTH = 708;

const INK = "#241e1a";
const INK_SOFT = "#63564c";
const VERMILION = "#c53d2f";
const AIZOME = "#354b6e";
const GOLD = "#c6963a";
const WASHI = "#faf6ed";

const gradeColors: Record<Grade, string> = {
  daikichi: VERMILION,
  kichi: VERMILION,
  chukichi: VERMILION,
  shokichi: INK,
  suekichi: INK,
  kyo: AIZOME,
  daikyo: AIZOME,
};

interface Block {
  text: string;
  size: number;
  weight: 400 | 700;
  color: string;
  lineHeight: number;
  /** 앞 글과의 간격 */
  gap: number;
}

const font = ({ size, weight }: Pick<Block, "size" | "weight">) =>
  `${weight} ${size}px "Gowun Batang", serif`;

function blocksOf(content: CardContent): Block[] {
  const blocks: (Block | undefined)[] = [
    content.newYear === undefined
      ? undefined
      : { text: content.newYear, size: 38, weight: 700, color: VERMILION, lineHeight: 1.4, gap: 0 },
    { text: content.kind, size: 38, weight: 400, color: INK_SOFT, lineHeight: 1.4, gap: 10 },
    {
      text: content.gradeName,
      size: 150,
      weight: 700,
      color: gradeColors[content.grade],
      lineHeight: 1.2,
      gap: 14,
    },
    {
      text: content.summary,
      size: content.meaning === undefined ? 48 : 56,
      weight: 700,
      color: INK,
      lineHeight: 1.45,
      gap: 38,
    },
    content.meaning === undefined
      ? undefined
      : { text: content.meaning, size: 40, weight: 400, color: INK, lineHeight: 1.4, gap: 6 },
    content.source === undefined
      ? undefined
      : { text: content.source, size: 30, weight: 400, color: INK_SOFT, lineHeight: 1.4, gap: 6 },
    { text: content.detail, size: 37, weight: 400, color: INK, lineHeight: 1.82, gap: 32 },
    content.luckyItem === undefined
      ? undefined
      : { text: content.luckyItem, size: 35, weight: 700, color: VERMILION, lineHeight: 1.4, gap: 28 },
    { text: content.date, size: 30, weight: 400, color: INK_SOFT, lineHeight: 1.4, gap: 22 },
  ];
  return blocks.filter((block) => block !== undefined);
}

function drawBackground(c: CanvasRenderingContext2D) {
  const sky = c.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#c9d9eb");
  sky.addColorStop(0.32, "#e8dce4");
  sky.addColorStop(0.7, "#f8e1da");
  sky.addColorStop(1, "#ecd3c0");
  c.fillStyle = sky;
  c.fillRect(0, 0, WIDTH, HEIGHT);

  // 은은한 아침 햇살 원
  const sun = c.createRadialGradient(WIDTH / 2, 240, 20, WIDTH / 2, 240, 520);
  sun.addColorStop(0, "rgb(255 252 244 / 0.88)");
  sun.addColorStop(1, "rgb(255 252 244 / 0)");
  c.fillStyle = sun;
  c.fillRect(0, 0, WIDTH, HEIGHT);

  // 양 모서리의 서정적인 벚꽃 구름 실루엣
  c.save();
  const blossoms: [number, number, number, string][] = [
    [60, 70, 150, "rgb(243 193 209 / 0.55)"],
    [175, 40, 105, "rgb(253 228 236 / 0.65)"],
    [WIDTH - 60, 80, 155, "rgb(243 193 209 / 0.55)"],
    [WIDTH - 180, 45, 105, "rgb(253 228 236 / 0.65)"],
    [70, HEIGHT - 70, 120, "rgb(243 193 209 / 0.42)"],
    [WIDTH - 75, HEIGHT - 80, 125, "rgb(243 193 209 / 0.42)"],
  ];
  for (const [bx, by, r, color] of blossoms) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(bx, by, r, 0, Math.PI * 2);
    c.fill();
  }

  // 흩날리는 작은 벚꽃잎 포인트
  c.fillStyle = "rgb(246 196 210 / 0.8)";
  const petals: [number, number, number][] = [
    [72, 420, -0.4],
    [1010, 360, 0.5],
    [54, 880, 0.3],
    [1024, 940, -0.5],
    [240, 1280, 0.2],
    [850, 1265, -0.3],
  ];
  for (const [px, py, rot] of petals) {
    c.save();
    c.translate(px, py);
    c.rotate(rot);
    c.beginPath();
    c.ellipse(0, 0, 11, 6, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.restore();
}

function drawPaper(c: CanvasRenderingContext2D, newYear: boolean) {
  const { x, y, width, height } = PAPER;
  c.save();
  c.shadowColor = "rgb(36 30 26 / 0.2)";
  c.shadowBlur = 44;
  c.shadowOffsetY = 14;
  c.fillStyle = WASHI;
  c.fillRect(x, y, width, height);
  c.restore();

  // 은은한 오미쿠지 접힘선
  c.save();
  c.strokeStyle = "rgb(198 180 156 / 0.4)";
  c.lineWidth = 2;
  c.setLineDash([12, 12]);
  for (const offset of [0.34, 0.68]) {
    const lineY = y + height * offset;
    c.beginPath();
    c.moveTo(x + 36, lineY);
    c.lineTo(x + width - 36, lineY);
    c.stroke();
  }
  c.restore();

  // 우측 상단 은은한 신사 방울 인장 워터마크
  c.save();
  c.translate(x + width - 150, y + 150);
  c.strokeStyle = "rgb(197 61 47 / 0.12)";
  c.lineWidth = 5;
  c.beginPath();
  c.arc(0, 0, 68, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 2.5;
  c.setLineDash([7, 6]);
  c.beginPath();
  c.arc(0, 0, 56, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.arc(0, -6, 22, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.moveTo(-22, -6);
  c.lineTo(22, -6);
  c.stroke();
  c.restore();

  const frame = (inset: number, lineWidth: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = lineWidth;
    c.strokeRect(x + inset, y + inset, width - inset * 2, height - inset * 2);
  };
  if (newYear) {
    frame(8, 12, VERMILION);
    frame(26, 6, GOLD);
    frame(42, 4, GOLD);
  } else {
    frame(22, 3, "rgb(197 61 47 / 0.55)");
    frame(34, 2, "rgb(198 150 58 / 0.5)");
    // 네 모서리 전통 장식
    c.strokeStyle = VERMILION;
    c.lineWidth = 4;
    const corner = 26;
    const corners: [number, number, number, number][] = [
      [x + 34, y + 34, 1, 1],
      [x + width - 34, y + 34, -1, 1],
      [x + 34, y + height - 34, 1, -1],
      [x + width - 34, y + height - 34, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      c.beginPath();
      c.moveTo(cx, cy + dy * corner);
      c.lineTo(cx, cy);
      c.lineTo(cx + dx * corner, cy);
      c.stroke();
    }
  }
}

function drawText(c: CanvasRenderingContext2D, blocks: Block[]) {
  const lines = blocks.flatMap((block) => {
    c.font = font(block);
    const height = block.size * block.lineHeight;
    return wrapText(block.text, TEXT_WIDTH, (text) => c.measureText(text).width).map(
      (text, index) => ({ text, block, height, gap: index === 0 ? block.gap : 0 }),
    );
  });
  const total = lines.reduce((sum, line) => sum + line.gap + line.height, 0);

  // 글이 종이보다 길어지면 전체를 줄여서 넣는다.
  const scale = Math.min(1, (PAPER.height - 130) / total);
  c.save();
  c.translate(WIDTH / 2, PAPER.y + (PAPER.height - total * scale) / 2);
  c.scale(scale, scale);
  c.textAlign = "center";
  c.textBaseline = "middle";
  let y = 0;
  for (const { text, block, height, gap } of lines) {
    y += gap;
    c.font = font(block);
    c.fillStyle = block.color;
    c.fillText(text, 0, y + height / 2);
    y += height;
  }
  c.restore();
}

/** 결과를 공유용 PNG로 그린다. */
export async function drawCard(content: CardContent): Promise<Blob> {
  const blocks = blocksOf(content);
  const site: Block = {
    text: `Fortune Chime  ·  ${content.site}`,
    size: 36,
    weight: 700,
    color: INK,
    lineHeight: 1,
    gap: 0,
  };

  // 글꼴이 글자별로 나뉘어 있어, 쓸 글자를 알려줘야 필요한 조각을 받는다.
  // 받지 못해도 기기의 글꼴로 그린다.
  await Promise.allSettled(
    [...blocks, site].map((block) => document.fonts.load(font(block), block.text)),
  );

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("이미지를 그릴 수 없습니다.");

  drawBackground(c);
  drawPaper(c, content.newYear !== undefined);
  drawText(c, blocks);
  c.font = font(site);
  c.fillStyle = site.color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(site.text, WIDTH / 2, (PAPER.y + PAPER.height + HEIGHT) / 2);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("이미지를 만들지 못했습니다."))),
      "image/png",
    );
  });
}
