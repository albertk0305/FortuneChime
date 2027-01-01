import { type CSSProperties, useEffect, useRef, useState } from "react";
import bgMainUrl from "./assets/bg-main.webp";
import { useMessages } from "./i18n/index.ts";
import {
  playIntroChimeSound,
  probeSfxAutoplay,
  type SoundSettings,
  tryUnlockBgm,
} from "./sound.ts";

const INTRO_DURATION_MS = 2750;
const SKIP_FADE_MS = 240;

type Phase = "checking" | "waiting" | "ringing";

type ChimeMotif = "hero" | "sakura" | "gold";

interface ChimeSpec {
  id: string;
  /** 화면 가로 위치 (%) */
  left: number;
  /** 좁은 휴대폰 화면에서의 가로 위치 (%) */
  mobileLeft?: number;
  /** 처마 봉에서 종 꼭대기까지 줄 길이 (px) */
  cord: number;
  /** 크기 배율 (가운데 대표 종이 가장 크고 선명함) */
  scale: number;
  /** 뒤쪽 종에 살짝 주는 피사계 심도 블러 (px) */
  blur: number;
  /** 바람이 오른쪽에서 불어와 차례로 흔들리는 지연 (s) */
  delay: number;
  /** 종 흔들림 각도 크기 */
  swing: number;
  motif: ChimeMotif;
  /** 좁은 휴대폰 화면에서는 바깥쪽 두 종을 숨겨 중앙 세 종에 시선을 모은다. */
  outer?: boolean;
  /** 소리가 퍼지는 파동 링 표시 여부 */
  ringDelay?: number;
}

// 처마 아래 줄지어 걸린 유리 풍경(후린) 5개 — 가운데 종이 가장 가깝고 선명한 주인공
const CHIMES: readonly ChimeSpec[] = [
  { id: "far-left", left: 13, cord: 58, scale: 0.78, blur: 1.4, delay: 0.34, swing: 12, motif: "sakura", outer: true },
  { id: "mid-left", left: 31, mobileLeft: 19, cord: 92, scale: 0.96, blur: 0.25, delay: 0.22, swing: 15, motif: "sakura", ringDelay: 0.6 },
  { id: "hero", left: 50, mobileLeft: 50, cord: 74, scale: 1.22, blur: 0, delay: 0.12, swing: 16, motif: "hero", ringDelay: 0.32 },
  { id: "mid-right", left: 69, mobileLeft: 81, cord: 60, scale: 0.94, blur: 0.3, delay: 0.04, swing: 14, motif: "gold", ringDelay: 0.1 },
  { id: "far-right", left: 87, cord: 82, scale: 0.76, blur: 1.5, delay: 0, swing: 11, motif: "gold", outer: true },
];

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

// 초반 바람결에 흩날리는 14장 + 화면을 풍성하게 휩쓸고 지나가는 벚꽃잎 68장
const PETALS: readonly PetalSpec[] = Array.from({ length: 82 }, (_, i) => {
  const seed = (n: number) => {
    const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const tones: readonly PetalSpec["tone"][] = ["pale", "blush", "rose"];
  const earlyBreeze = i < 14;
  const layer = i % 6;
  const foreground = !earlyBreeze && layer === 0;
  const midground = earlyBreeze || layer === 1 || layer === 2;
  return {
    id: i,
    startX: earlyBreeze ? 76 + seed(1) * 34 : 68 + seed(1) * 68,
    startY: earlyBreeze ? -6 + seed(2) * 58 : -22 + seed(2) * 116,
    driftX: earlyBreeze ? -(95 + seed(3) * 42) : -(125 + seed(3) * 65),
    driftY: earlyBreeze ? 24 + seed(4) * 36 : 18 + seed(4) * 56,
    size: foreground
      ? 48 + seed(5) * 30
      : midground
        ? 22 + seed(5) * 18
        : 14 + seed(5) * 12,
    delay: earlyBreeze
      ? 0.08 + (i / 14) * 0.44 + seed(6) * 0.08
      : 0.62 + ((i - 14) / 68) * 0.72 + seed(6) * 0.1,
    duration: earlyBreeze
      ? 1.15 + seed(7) * 0.42
      : foreground
        ? 0.94 + seed(7) * 0.34
        : 1.08 + seed(7) * 0.5,
    spin: (seed(8) > 0.5 ? 1 : -1) * (220 + seed(9) * 340),
    tone: tones[i % 3] ?? "blush",
    blur: foreground ? 1.8 : earlyBreeze && i % 4 === 0 ? 0.8 : i % 8 === 0 ? 0.8 : 0,
  };
});

function FurinChime({ chime }: { chime: ChimeSpec }) {
  const gradId = `furin-glass-${chime.id}`;
  const clipId = `furin-clip-${chime.id}`;
  const paperId = `furin-paper-${chime.id}`;
  const isHero = chime.motif === "hero";
  const isGold = chime.motif === "gold";

  const style = {
    "--chime-left": `${chime.left}%`,
    ...(chime.mobileLeft !== undefined ? { "--chime-left-mobile": `${chime.mobileLeft}%` } : {}),
    "--chime-cord": `${chime.cord}px`,
    "--chime-scale": chime.scale,
    "--chime-blur": `${chime.blur}px`,
    "--chime-delay": `${chime.delay}s`,
    "--chime-swing": `${chime.swing}deg`,
  } as CSSProperties;

  return (
    <div
      className={
        chime.outer
          ? "intro-chime intro-chime-outer"
          : isHero
            ? "intro-chime intro-chime-hero"
            : "intro-chime"
      }
      style={style}
    >
      <div className="intro-chime-pivot">
        <span className="intro-chime-cord" />

        <div className="intro-chime-bell-wrap">
          {chime.ringDelay !== undefined && (
            <div
              className={isHero ? "intro-chime-waves hero" : "intro-chime-waves"}
              style={{ "--ring-delay": `${chime.ringDelay}s` } as CSSProperties}
            >
              <span />
              <span />
            </div>
          )}
          {isHero && <div className="intro-bell-glow" />}

          {/* 투명 유리 풍경(후린) 갓 + 내부 추 */}
          <svg className="intro-furin-svg" viewBox="0 0 100 104" aria-hidden="true">
            <defs>
              <radialGradient id={gradId} cx="35%" cy="30%" r="68%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
                <stop offset="38%" stopColor={isGold ? "#fff4dc" : "#f4fbff"} stopOpacity="0.34" />
                <stop offset="78%" stopColor={isHero ? "#b8e6ea" : isGold ? "#f4c890" : "#ffd6e4"} stopOpacity="0.32" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.56" />
              </radialGradient>
              <clipPath id={clipId}>
                <path d="M50 18 C27 18 14 34 14 54 C14 68 20 77 27 82 L73 82 C80 77 86 68 86 54 C86 34 73 18 50 18 Z" />
              </clipPath>
            </defs>

            {/* 위쪽 매듭 */}
            <path d="M50 2 L50 19" stroke="#b94132" strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="50" cy="17" rx="5.5" ry="2.6" fill="#c94635" stroke="#6c2218" strokeWidth="1" />

            {/* 내부에서 흔들리는 유리 추(설) */}
            <g className="intro-furin-clapper">
              <line x1="50" y1="20" x2="50" y2="80" stroke="#cf4b3a" strokeWidth="1.7" />
              <rect
                x="46.5"
                y="67"
                width="7"
                height="13"
                rx="3.5"
                fill={isGold ? "#e89a3c" : "#de4a4a"}
                stroke="#ffffff"
                strokeOpacity="0.6"
                strokeWidth="0.9"
              />
            </g>

            {/* 유리 갓 내부 채색 문양 */}
            <g clipPath={`url(#${clipId})`}>
              <path
                d="M50 18 C27 18 14 34 14 54 C14 68 20 77 27 82 L73 82 C80 77 86 68 86 54 C86 34 73 18 50 18 Z"
                fill={`url(#${gradId})`}
              />

              {isHero ? (
                <>
                  {/* 맑은 청록 물결 띠 + 흩날리는 연분홍 벚꽃 */}
                  <path
                    d="M12 64 Q32 58 50 64 T88 62 L88 86 L12 86 Z"
                    fill="#1da9b2"
                    fillOpacity="0.52"
                  />
                  <path
                    d="M12 71 Q34 66 52 71 T88 70 L88 86 L12 86 Z"
                    fill="#14808c"
                    fillOpacity="0.46"
                  />
                  {/* 대표 벚꽃 송이 */}
                  <g transform="translate(46 43)">
                    <circle cx="0" cy="-7" r="5" fill="#ffd2e0" fillOpacity="0.92" />
                    <circle cx="6.6" cy="-2.1" r="5" fill="#ffbfd4" fillOpacity="0.92" />
                    <circle cx="4.1" cy="5.6" r="5" fill="#ffd2e0" fillOpacity="0.9" />
                    <circle cx="-4.1" cy="5.6" r="5" fill="#ffbfd4" fillOpacity="0.9" />
                    <circle cx="-6.6" cy="-2.1" r="5" fill="#ffe4ed" fillOpacity="0.94" />
                    <circle cx="0" cy="0" r="2.7" fill="#e6556f" />
                  </g>
                  <g transform="translate(67 51) scale(0.68)">
                    <circle cx="0" cy="-6.5" r="4.8" fill="#ffe4ed" fillOpacity="0.9" />
                    <circle cx="6.2" cy="-2" r="4.8" fill="#ffc4d6" fillOpacity="0.9" />
                    <circle cx="3.8" cy="5.2" r="4.8" fill="#ffe4ed" fillOpacity="0.88" />
                    <circle cx="-3.8" cy="5.2" r="4.8" fill="#ffc4d6" fillOpacity="0.88" />
                    <circle cx="-6.2" cy="-2" r="4.8" fill="#fff0f5" fillOpacity="0.92" />
                    <circle cx="0" cy="0" r="2.5" fill="#d94d66" />
                  </g>
                  <ellipse cx="29" cy="52" rx="4.2" ry="2.4" transform="rotate(-24 29 52)" fill="#ffcadb" fillOpacity="0.88" />
                </>
              ) : isGold ? (
                <>
                  {/* 따뜻한 금빛·주홍 꽃 문양 */}
                  <path
                    d="M12 68 Q36 62 54 67 T88 65 L88 86 L12 86 Z"
                    fill="#d9892f"
                    fillOpacity="0.34"
                  />
                  <g transform="translate(42 46) scale(0.86)">
                    <circle cx="0" cy="-6.5" r="4.6" fill="#ffd97d" fillOpacity="0.9" />
                    <circle cx="6.2" cy="-2" r="4.6" fill="#f7b74a" fillOpacity="0.88" />
                    <circle cx="3.8" cy="5.2" r="4.6" fill="#ffd97d" fillOpacity="0.88" />
                    <circle cx="-3.8" cy="5.2" r="4.6" fill="#f7b74a" fillOpacity="0.88" />
                    <circle cx="-6.2" cy="-2" r="4.6" fill="#ffe6a3" fillOpacity="0.92" />
                    <circle cx="0" cy="0" r="2.6" fill="#c9462c" />
                  </g>
                  <g transform="translate(65 55) scale(0.58)">
                    <circle cx="0" cy="-6.5" r="4.6" fill="#ffe4a3" fillOpacity="0.88" />
                    <circle cx="6.2" cy="-2" r="4.6" fill="#f7b74a" fillOpacity="0.86" />
                    <circle cx="3.8" cy="5.2" r="4.6" fill="#ffe4a3" fillOpacity="0.86" />
                    <circle cx="-3.8" cy="5.2" r="4.6" fill="#f7b74a" fillOpacity="0.86" />
                    <circle cx="-6.2" cy="-2" r="4.6" fill="#fff0c9" fillOpacity="0.9" />
                    <circle cx="0" cy="0" r="2.4" fill="#c9462c" />
                  </g>
                </>
              ) : (
                <>
                  {/* 연분홍 벚꽃 띠 문양 */}
                  <path
                    d="M12 66 Q32 61 52 67 T88 64 L88 86 L12 86 Z"
                    fill="#ec8da8"
                    fillOpacity="0.34"
                  />
                  <g transform="translate(55 46) scale(0.84)">
                    <circle cx="0" cy="-6.5" r="4.6" fill="#ffe2ec" fillOpacity="0.92" />
                    <circle cx="6.2" cy="-2" r="4.6" fill="#ffb8ce" fillOpacity="0.9" />
                    <circle cx="3.8" cy="5.2" r="4.6" fill="#ffe2ec" fillOpacity="0.9" />
                    <circle cx="-3.8" cy="5.2" r="4.6" fill="#ffb8ce" fillOpacity="0.9" />
                    <circle cx="-6.2" cy="-2" r="4.6" fill="#fff2f6" fillOpacity="0.94" />
                    <circle cx="0" cy="0" r="2.5" fill="#d94d66" />
                  </g>
                  <ellipse cx="32" cy="56" rx="4.5" ry="2.5" transform="rotate(20 32 56)" fill="#ffd4e2" fillOpacity="0.86" />
                </>
              )}

              {/* 유리 광택 반사 하이라이트 */}
              <path
                d="M27 31 C21 39 20 51 23 62"
                fill="none"
                stroke="#ffffff"
                strokeWidth="4.6"
                strokeLinecap="round"
                opacity="0.72"
              />
              <circle cx="34" cy="27" r="2.4" fill="#ffffff" opacity="0.85" />
              <path
                d="M75 34 C80 42 80 54 76 64"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.46"
              />
            </g>

            {/* 유리 갓 테두리 & 아래쪽 절단면 반짝임 */}
            <path
              d="M50 18 C27 18 14 34 14 54 C14 68 20 77 27 82 L73 82 C80 77 86 68 86 54 C86 34 73 18 50 18 Z"
              fill="none"
              stroke="rgba(255, 250, 244, 0.78)"
              strokeWidth="1.8"
            />
            <ellipse
              cx="50"
              cy="82"
              rx="23"
              ry="3.6"
              fill="rgba(255, 252, 246, 0.24)"
              stroke="rgba(255, 252, 246, 0.76)"
              strokeWidth="1.3"
            />

            {/* 종이띠로 이어지는 아래쪽 실 */}
            <line x1="50" y1="80" x2="50" y2="104" stroke="#cf4b3a" strokeWidth="1.5" />
          </svg>
        </div>

        {/* 바람에 나부끼는 화지 종이띠(단자쿠) */}
        <svg className="intro-tanzaku-svg" viewBox="0 0 38 118" aria-hidden="true">
          <defs>
            <linearGradient id={paperId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fffdf9" />
              <stop offset="68%" stopColor="#fbf4e8" />
              <stop
                offset="100%"
                stopColor={isHero ? "#25a3ad" : isGold ? "#e8b45c" : "#f4a8be"}
              />
            </linearGradient>
          </defs>
          <rect
            x="4"
            y="4"
            width="30"
            height="110"
            rx="2"
            fill={`url(#${paperId})`}
            stroke="#593a24"
            strokeOpacity="0.48"
            strokeWidth="1.1"
          />
          <rect
            x="6.5"
            y="6.5"
            width="25"
            height="105"
            rx="1"
            fill="none"
            stroke={isHero ? "#1f8e97" : isGold ? "#c98b32" : "#d96c8c"}
            strokeOpacity="0.38"
            strokeWidth="0.8"
          />
          {/* 위쪽 끈 구멍 */}
          <circle cx="19" cy="11" r="2.2" fill="#f2e6d4" stroke="#c94635" strokeWidth="1.2" />
          {/* 벚꽃 문양 */}
          <g fill="#e86f93" opacity="0.88">
            <circle cx="13" cy="24" r="2.6" />
            <circle cx="24" cy="34" r="3.2" />
            <circle cx="15" cy="48" r="2.3" opacity="0.72" />
            <circle cx="23" cy="60" r="2.1" opacity="0.62" />
          </g>
          <g fill="#ffd2e0" opacity="0.9">
            <circle cx="13" cy="24" r="1" />
            <circle cx="24" cy="34" r="1.2" />
          </g>
          {/* 세로 전통 장식선 */}
          <line
            x1="19"
            y1="68"
            x2="19"
            y2="98"
            stroke={isHero ? "#114d54" : "#6e3d28"}
            strokeOpacity="0.36"
            strokeWidth="1.3"
            strokeDasharray="6 3 12 3"
          />
        </svg>
      </div>
    </div>
  );
}

interface Props {
  sound: SoundSettings;
  onDone: () => void;
}

export function IntroOverlay({ sound, onDone }: Props) {
  const t = useMessages();
  const [phase, setPhase] = useState<Phase>(() =>
    sound.muted || sound.sfxVolume === 0 ? "ringing" : "checking",
  );
  const [skipping, setSkipping] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const startedRef = useRef(sound.muted || sound.sfxVolume === 0);

  function startRinging(fromUserGesture: boolean) {
    if (startedRef.current) return;
    startedRef.current = true;
    playIntroChimeSound(soundRef.current, fromUserGesture);
    if (fromUserGesture) {
      tryUnlockBgm(soundRef.current);
    }
    setPhase("ringing");
  }

  useEffect(() => {
    if (startedRef.current) return;
    let cancelled = false;
    void probeSfxAutoplay().then((allowed) => {
      if (cancelled || startedRef.current) return;
      if (allowed) {
        startRinging(false);
      } else {
        setPhase("waiting");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (phase !== "ringing") return;
    const timer = setTimeout(() => doneRef.current(), INTRO_DURATION_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (!skipping) return;
    const timer = setTimeout(() => doneRef.current(), SKIP_FADE_MS);
    return () => clearTimeout(timer);
  }, [skipping]);

  function handleInteract() {
    if (skipping) return;
    if (phase !== "ringing") {
      startRinging(true);
      return;
    }
    setSkipping(true);
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handleInteract();
      } else if (event.key === "Escape") {
        setSkipping(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, skipping]);

  const isRinging = phase === "ringing";
  const overlayClass = [
    "intro-overlay",
    isRinging ? "ringing" : "idle",
    skipping ? "skipping" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={overlayClass}
      role="dialog"
      aria-label={t.intro.label}
      onClick={handleInteract}
    >
      {/* 블러 처리된 메인 신사 배경 + 처마 아래 유리 풍경(후린) 열 */}
      <div className="intro-scene" aria-hidden="true">
        <img className="intro-backdrop-img" src={bgMainUrl} alt="" draggable={false} />
        <div className="intro-vignette" />

        {/* 메인 배경 처마와 어울리는 주홍·원목 처마와 풍경 걸이 봉 */}
        <div className="intro-eaves">
          <div className="intro-eaves-beam" />
          <div className="intro-eaves-rod" />
        </div>

        <div className="intro-chime-row">
          {CHIMES.map((chime) => (
            <FurinChime key={chime.id} chime={chime} />
          ))}
        </div>

        <p className="intro-brand">Fortune Chime</p>
      </div>

      {/* 종이 울리기 시작하면 벚꽃 폭풍(사쿠라 후부키) + 연분홍 꽃보라 막으로 메인 화면을 연다 */}
      {isRinging && (
        <>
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
        </>
      )}

      {phase === "waiting" && <span className="intro-enter">{t.intro.enter}</span>}
      {isRinging && <span className="intro-skip">{t.intro.skip}</span>}
    </div>
  );
}
