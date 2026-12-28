import type { Grade } from "../../shared/fortune.ts";
import { wrapText } from "./wrap.ts";

export interface CardContent {
  grade: Grade;
  /** "종합 · 7번"처럼 종류와 번호 */
  kind: string;
  gradeName: string;
  summary: string;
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
const PAPER = { x: 90, y: 80, width: 900, height: 1110 };
const TEXT_WIDTH = 720;

const INK = "#26354d";
const INK_SOFT = "#55647a";
const VERMILION = "#b93a2a";
const GOLD = "#c79a3b";

const gradeColors: Record<Grade, string> = {
  daikichi: VERMILION,
  kichi: VERMILION,
  chukichi: VERMILION,
  shokichi: INK,
  suekichi: INK,
  kyo: "#4b5a86",
  daikyo: "#4b5a86",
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
      : { text: content.newYear, size: 40, weight: 700, color: VERMILION, lineHeight: 1.4, gap: 0 },
    { text: content.kind, size: 40, weight: 400, color: INK_SOFT, lineHeight: 1.4, gap: 12 },
    {
      text: content.gradeName,
      size: 150,
      weight: 700,
      color: gradeColors[content.grade],
      lineHeight: 1.2,
      gap: 12,
    },
    { text: content.summary, size: 50, weight: 700, color: INK, lineHeight: 1.45, gap: 36 },
    content.source === undefined
      ? undefined
      : { text: content.source, size: 30, weight: 400, color: INK_SOFT, lineHeight: 1.4, gap: 6 },
    { text: content.detail, size: 38, weight: 400, color: INK, lineHeight: 1.8, gap: 32 },
    content.luckyItem === undefined
      ? undefined
      : { text: content.luckyItem, size: 36, weight: 700, color: VERMILION, lineHeight: 1.4, gap: 28 },
    { text: content.date, size: 32, weight: 400, color: INK_SOFT, lineHeight: 1.4, gap: 24 },
  ];
  return blocks.filter((block) => block !== undefined);
}

function drawBackground(c: CanvasRenderingContext2D) {
  const sky = c.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#b9cbdd");
  sky.addColorStop(0.6, "#dfe5ea");
  sky.addColorStop(1, "#f3dcd0");
  c.fillStyle = sky;
  c.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawPaper(c: CanvasRenderingContext2D, newYear: boolean) {
  const { x, y, width, height } = PAPER;
  c.save();
  c.shadowColor = "rgb(38 53 77 / 0.25)";
  c.shadowBlur = 40;
  c.shadowOffsetY = 12;
  c.fillStyle = "#fdfcf9";
  c.fillRect(x, y, width, height);
  c.restore();

  const frame = (inset: number, lineWidth: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = lineWidth;
    c.strokeRect(x + inset, y + inset, width - inset * 2, height - inset * 2);
  };
  if (newYear) {
    frame(6, 12, VERMILION);
    frame(24, 6, GOLD);
    frame(40, 6, GOLD);
  } else {
    frame(24, 3, "#b8c4d0");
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
  const scale = Math.min(1, (PAPER.height - 120) / total);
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
    size: 38,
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
