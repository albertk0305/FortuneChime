import { type CSSProperties, useEffect, useRef, useState } from "react";
import introBgUrl from "./assets/intro-bg.webp";
import introSuzuoUrl from "./assets/intro-suzuo.webp";
import { useMessages } from "./i18n/index.ts";

const INTRO_DURATION_MS = 2700;
const SKIP_FADE_MS = 240;

interface PetalSpec {
  id: number;
  startX: number;
  startY: number;
  driftX: number;
  driftY: number;
  size: number;
  delay: number;
  duration: number;
  spin: number;
  tone: "pale" | "blush" | "rose";
  blur: number;
}

// 화면 전체를 풍성하게 덮으며 대각선으로 휩쓸고 지나가는 벚꽃잎(사쿠라 후부키) 76장
const PETALS: readonly PetalSpec[] = Array.from({ length: 76 }, (_, i) => {
  const seed = (n: number) => {
    const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const tones: readonly PetalSpec["tone"][] = ["pale", "blush", "rose"];
  const layer = i % 6;
  const foreground = layer === 0;
  const midground = layer === 1 || layer === 2;
  return {
    id: i,
    startX: 68 + seed(1) * 68,
    startY: -22 + seed(2) * 116,
    driftX: -(125 + seed(3) * 65),
    driftY: 18 + seed(4) * 56,
    size: foreground
      ? 48 + seed(5) * 32
      : midground
        ? 26 + seed(5) * 20
        : 14 + seed(5) * 13,
    delay: 0.56 + (i / 76) * 0.68 + seed(6) * 0.1,
    duration: foreground ? 0.92 + seed(7) * 0.35 : 1.05 + seed(7) * 0.52,
    spin: (seed(8) > 0.5 ? 1 : -1) * (220 + seed(9) * 340),
    tone: tones[i % 3] ?? "blush",
    blur: foreground ? 1.8 : i % 8 === 0 ? 0.8 : 0,
  };
});

interface Props {
  onDone: () => void;
}

export function IntroOverlay({ onDone }: Props) {
  const t = useMessages();
  const [skipping, setSkipping] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const timer = setTimeout(() => doneRef.current(), INTRO_DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!skipping) return;
    const timer = setTimeout(() => doneRef.current(), SKIP_FADE_MS);
    return () => clearTimeout(timer);
  }, [skipping]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
        setSkipping(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      className={skipping ? "intro-overlay skipping" : "intro-overlay"}
      role="dialog"
      aria-label={t.intro.label}
      onClick={() => setSkipping(true)}
    >
      {/* 애니메이션 신사 처마 배경 + 흔들리는 황동 종·긴 종줄(스즈오) */}
      <div className="intro-scene" aria-hidden="true">
        <img className="intro-backdrop-img" src={introBgUrl} alt="" draggable={false} />
        <div className="intro-vignette" />

        <div className="intro-bell-rig">
          {/* 종소리 금빛·벚꽃빛 울림 파동 */}
          <div className="intro-chime-waves">
            <span />
            <span />
            <span />
          </div>
          <div className="intro-bell-glow" />
          <img
            className="intro-suzuo-img"
            src={introSuzuoUrl}
            alt=""
            draggable={false}
          />
        </div>

        <p className="intro-brand">Fortune Chime</p>
      </div>

      {/* 화면을 덮으며 지나가는 벚꽃잎 (사쿠라 후부키) + 연분홍 꽃보라 막 */}
      <div className="intro-sakura-veil" aria-hidden="true" />
      <div className="intro-sakura-flurry" aria-hidden="true">
        {PETALS.map((petal) => {
          const style = {
            "--sx": `${petal.startX}vw`,
            "--sy": `${petal.startY}dvh`,
            "--dx": `${petal.driftX}vw`,
            "--dy": `${petal.driftY}dvh`,
            "--size": `${petal.size}px`,
            "--delay": `${petal.delay}s`,
            "--dur": `${petal.duration}s`,
            "--spin": `${petal.spin}deg`,
            "--blur": `${petal.blur}px`,
          } as CSSProperties;
          return (
            <svg
              key={petal.id}
              className={`sakura-petal ${petal.tone}`}
              style={style}
              viewBox="0 0 32 32"
            >
              <path
                d="M16 29 C11 25 5 18 6 11 C7 6 11 4 14 6 L16 10 L18 6 C21 4 25 6 26 11 C27 18 21 25 16 29 Z"
                fill="currentColor"
              />
              <path
                d="M16 27 Q16 19 16 12"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.45"
              />
            </svg>
          );
        })}
      </div>

      <span className="intro-skip">{t.intro.skip}</span>
    </div>
  );
}
