import type { ReactNode } from "react";
import bgMainUrl from "./assets/bg-main.webp";
import bgTieUrl from "./assets/bg-tie.webp";
import mascotComfortUrl from "./assets/mascot-comfort.webp";
import mascotDefaultUrl from "./assets/mascot-default.webp";
import mascotHappyUrl from "./assets/mascot-happy.webp";
import tubeUrl from "./assets/tube.webp";

// art 폴더는 비공개 레포에서 가져온다. 파일이 없으면 수채화·먹선 스타일 기본 아트를 보여준다.
const files = import.meta.glob<string>("./art/*.{png,webp,avif}", {
  eager: true,
  query: "?url",
  import: "default",
});

function findArt(name: string): string | undefined {
  const entry = Object.entries(files).find(([path]) => path.startsWith(`./art/${name}.`));
  return entry?.[1];
}

function Art({ name, fallback }: { name: string; fallback: ReactNode }) {
  const src = findArt(name);
  return src ? <img className="art" src={src} alt="" draggable={false} /> : fallback;
}

export function Backdrop({ place }: { place: "main" | "tie" }) {
  // 묶는 곳 배경이 있으면 우선 사용하고, 없으면 수채화풍 밤벚꽃 신사 배경을 사용한다.
  if (place === "tie") {
    const tieArt = findArt("bg-tie");
    const mainArt = findArt("bg-main");
    if (tieArt) {
      return (
        <div className="backdrop backdrop-tie" aria-hidden="true">
          <img className="backdrop-photo" src={tieArt} alt="" draggable={false} />
        </div>
      );
    }
    if (mainArt) {
      return (
        <div className="backdrop dim" aria-hidden="true">
          <img className="backdrop-photo" src={mainArt} alt="" draggable={false} />
        </div>
      );
    }
    return (
      <div className="backdrop backdrop-tie" aria-hidden="true">
        <img className="backdrop-photo" src={bgTieUrl} alt="" draggable={false} />
        <div className="petals night-petals">
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  }

  return (
    <div className="backdrop backdrop-main" aria-hidden="true">
      <Art
        name="bg-main"
        fallback={
          <>
            <img className="backdrop-photo" src={bgMainUrl} alt="" draggable={false} />
            <div className="petals">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </>
        }
      />
    </div>
  );
}

export type Expression = "default" | "happy" | "comfort";

const mascotDefaults: Record<Expression, string> = {
  default: mascotDefaultUrl,
  happy: mascotHappyUrl,
  comfort: mascotComfortUrl,
};

export function Mascot({ expression }: { expression: Expression }) {
  return (
    <Art
      name={`mascot-${expression}`}
      fallback={<img className="art" src={mascotDefaults[expression]} alt="" draggable={false} />}
    />
  );
}

export function Tube() {
  return (
    <Art
      name="tube"
      fallback={<img className="art" src={tubeUrl} alt="" draggable={false} />}
    />
  );
}

export function Stick({ number }: { number: number }) {
  return (
    <div className="stick-art">
      <Art
        name="stick"
        fallback={
          <svg className="art" viewBox="0 0 60 300" aria-hidden="true">
            <defs>
              <linearGradient id="bamboo-wc" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#d9b47a" />
                <stop offset="0.4" stopColor="#f6e3be" />
                <stop offset="0.75" stopColor="#e8cb98" />
                <stop offset="1" stopColor="#c49b62" />
              </linearGradient>
              <linearGradient id="tip-red-wc" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#a72d22" />
                <stop offset="0.5" stopColor="#cf4537" />
                <stop offset="1" stopColor="#94241a" />
              </linearGradient>
            </defs>
            <rect
              x="7"
              y="4"
              width="46"
              height="292"
              rx="7"
              fill="url(#bamboo-wc)"
              stroke="#4d3726"
              strokeWidth="2"
            />
            <path d="M7 12 Q7 4 15 4 H45 Q53 4 53 12 V32 H7 Z" fill="url(#tip-red-wc)" stroke="#4d3726" strokeWidth="2" />
            <rect x="7" y="32" width="46" height="6" fill="#dfb559" stroke="#4d3726" strokeWidth="1.3" />
            <g stroke="#9b7340" strokeWidth="1.1" opacity="0.42">
              <line x1="17" y1="44" x2="17" y2="288" />
              <line x1="25" y1="78" x2="25" y2="270" />
              <line x1="42" y1="44" x2="42" y2="288" />
            </g>
          </svg>
        }
      />
      <span>{number}</span>
    </div>
  );
}

export function Paper() {
  return (
    <Art
      name="paper"
      fallback={
        <div className="paper-fallback" aria-hidden="true">
          <svg className="paper-ornament" viewBox="0 0 380 540" preserveAspectRatio="none">
            {/* 화지 외곽선 & 전통 이중 테두리 */}
            <rect x="10" y="10" width="360" height="520" fill="none" stroke="#c53d2f" strokeWidth="1.5" opacity="0.58" />
            <rect x="16" y="16" width="348" height="508" fill="none" stroke="#c6963a" strokeWidth="1" opacity="0.52" />
            {/* 네 모서리 전통 장식 (카도카자리) */}
            <g fill="none" stroke="#c53d2f" strokeWidth="2" opacity="0.72">
              <path d="M16 36 V16 H36" />
              <path d="M344 16 H364 V36" />
              <path d="M16 504 V524 H36" />
              <path d="M344 524 H364 V504" />
            </g>
            {/* 은은한 접힘 자국 */}
            <line x1="16" y1="184" x2="364" y2="184" stroke="#d5c6b0" strokeWidth="0.9" strokeDasharray="6 6" opacity="0.5" />
            <line x1="16" y1="364" x2="364" y2="364" stroke="#d5c6b0" strokeWidth="0.9" strokeDasharray="6 6" opacity="0.5" />
          </svg>
          <svg className="paper-seal" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="46" fill="none" stroke="#c53d2f" strokeWidth="3.5" />
            <circle cx="60" cy="60" r="38" fill="none" stroke="#c53d2f" strokeWidth="1.4" strokeDasharray="5 4" />
            <circle cx="60" cy="54" r="16" fill="none" stroke="#c53d2f" strokeWidth="2.8" />
            <line x1="45" y1="54" x2="75" y2="54" stroke="#c53d2f" strokeWidth="2.2" />
            <circle cx="60" cy="60" r="3.5" fill="#c53d2f" />
            <line x1="60" y1="63" x2="60" y2="75" stroke="#c53d2f" strokeWidth="2.4" />
          </svg>
        </div>
      }
    />
  );
}

export function NewYearFrame() {
  return (
    <div className="new-year-frame" aria-hidden="true">
      <Art
        name="frame-newyear"
        fallback={
          <div className="new-year-fallback">
            <svg viewBox="0 0 380 540" preserveAspectRatio="none">
              <defs>
                <linearGradient id="ny-gold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#b88428" />
                  <stop offset="0.35" stopColor="#f0d27a" />
                  <stop offset="0.65" stopColor="#c99535" />
                  <stop offset="1" stopColor="#f2d682" />
                </linearGradient>
              </defs>
              <rect x="3" y="3" width="374" height="534" fill="none" stroke="#c53d2f" strokeWidth="6" />
              <rect x="11" y="11" width="358" height="518" fill="none" stroke="url(#ny-gold)" strokeWidth="3.5" />
              <rect x="18" y="18" width="344" height="504" fill="none" stroke="url(#ny-gold)" strokeWidth="1.5" />
              {[
                [26, 26],
                [354, 26],
                [26, 514],
                [354, 514],
              ].map(([cx, cy]) => (
                <g key={`${cx}-${cy}`} transform={`translate(${cx} ${cy})`}>
                  <circle cx="0" cy="-6" r="4.5" fill="#c53d2f" />
                  <circle cx="5.7" cy="-1.8" r="4.5" fill="#c53d2f" />
                  <circle cx="3.5" cy="4.8" r="4.5" fill="#c53d2f" />
                  <circle cx="-3.5" cy="4.8" r="4.5" fill="#c53d2f" />
                  <circle cx="-5.7" cy="-1.8" r="4.5" fill="#c53d2f" />
                  <circle cx="0" cy="0" r="3" fill="#f0d27a" />
                </g>
              ))}
            </svg>
          </div>
        }
      />
    </div>
  );
}

export function Knot({ variant = 0 }: { variant?: number }) {
  const kind = ((variant % 3) + 3) % 3;
  return (
    <Art
      name="knot"
      fallback={
        <svg className="art" viewBox="0 0 96 100" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
          <defs>
            <linearGradient id={`omikuji-paper-${kind}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fffdf7" />
              <stop offset="0.65" stopColor="#f8f2e4" />
              <stop offset="1" stopColor="#e9dec8" />
            </linearGradient>
            <linearGradient id={`omikuji-shadow-${kind}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ddd1ba" />
              <stop offset="1" stopColor="#efe6d3" />
            </linearGradient>
          </defs>

          {kind === 0 && (
            <g stroke="#3c3027" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
              <path d="M44 6 C50 4 58 4 63 7 L58 26 L41 24 Z" fill={`url(#omikuji-paper-${kind})`} />
              <path d="M56 17 L64 19 L62 29 L52 27 Z" fill={`url(#omikuji-shadow-${kind})`} />

              <path d="M42 30 C35 48 29 68 24 91 L30 93 C36 72 41 52 47 34 Z" fill={`url(#omikuji-shadow-${kind})`} />
              <path
                d="M39 27 C30 43 18 67 8 86 L24 93 C32 73 39 51 46 31 Z"
                fill={`url(#omikuji-paper-${kind})`}
              />
              <path
                d="M35 42 C32 49 28 57 25 65 M23 69 C22 71 21 73 20 75"
                fill="none"
                stroke="#4a3c32"
                strokeWidth="1.15"
                opacity="0.65"
              />
              <rect
                x="13"
                y="76"
                width="9.5"
                height="9.5"
                rx="0.8"
                transform="rotate(22 17.75 80.75)"
                fill="none"
                stroke="#c53d2f"
                strokeWidth="1.35"
                opacity="0.82"
              />
              <path
                d="M16 79 L20 81 M15 82 L19 84"
                fill="none"
                stroke="#c53d2f"
                strokeWidth="0.95"
                opacity="0.72"
              />

              <path d="M52 29 C60 47 68 68 74 91 L68 93 C61 72 54 52 48 33 Z" fill={`url(#omikuji-shadow-${kind})`} />
              <path
                d="M52 26 C64 42 78 65 88 85 L73 92 C63 71 54 49 47 30 Z"
                fill={`url(#omikuji-paper-${kind})`}
              />
              <path
                d="M59 42 C64 51 70 63 76 76"
                fill="none"
                stroke="#4a3c32"
                strokeWidth="1.1"
                strokeDasharray="4 3 7 3"
                opacity="0.52"
              />

              <path
                d="M42 10 L33 21 C37 29 43 35 49 38 L58 31 C53 26 48 18 42 10 Z"
                fill={`url(#omikuji-paper-${kind})`}
              />
              <path
                d="M41 18 C43 22 46 26 49 30"
                fill="none"
                stroke="#4a3c32"
                strokeWidth="1.1"
                opacity="0.6"
              />
            </g>
          )}

          {kind === 1 && (
            <g stroke="#3c3027" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
              <path d="M34 7 C39 4 47 4 53 6 L55 24 L38 26 Z" fill={`url(#omikuji-paper-${kind})`} />
              <path d="M32 19 L40 17 L44 27 L34 29 Z" fill={`url(#omikuji-shadow-${kind})`} />

              <path d="M44 29 C36 47 28 69 21 90 L27 92 C34 71 42 50 48 33 Z" fill={`url(#omikuji-shadow-${kind})`} />
              <path
                d="M44 26 C31 42 17 65 7 85 L22 92 C32 71 42 49 49 30 Z"
                fill={`url(#omikuji-paper-${kind})`}
              />
              <path
                d="M36 43 C31 53 25 65 19 77"
                fill="none"
                stroke="#4a3c32"
                strokeWidth="1.1"
                strokeDasharray="5 3 6 3"
                opacity="0.52"
              />

              <path d="M54 30 C61 48 67 68 72 91 L66 93 C60 72 55 52 49 34 Z" fill={`url(#omikuji-shadow-${kind})`} />
              <path
                d="M57 27 C66 43 78 67 88 86 L72 93 C64 73 57 51 50 31 Z"
                fill={`url(#omikuji-paper-${kind})`}
              />
              <path
                d="M61 42 C64 49 68 57 71 65"
                fill="none"
                stroke="#4a3c32"
                strokeWidth="1.15"
                opacity="0.65"
              />
              <rect
                x="73"
                y="76"
                width="9.5"
                height="9.5"
                rx="0.8"
                transform="rotate(-22 77.75 80.75)"
                fill="none"
                stroke="#c53d2f"
                strokeWidth="1.35"
                opacity="0.82"
              />
              <path
                d="M75 79 L79 81 M76 82 L80 84"
                fill="none"
                stroke="#c53d2f"
                strokeWidth="0.95"
                opacity="0.72"
              />

              <path
                d="M54 10 L63 21 C59 29 53 35 47 38 L38 31 C43 26 48 18 54 10 Z"
                fill={`url(#omikuji-paper-${kind})`}
              />
              <path
                d="M55 18 C53 22 50 26 47 30"
                fill="none"
                stroke="#4a3c32"
                strokeWidth="1.1"
                opacity="0.6"
              />
            </g>
          )}

          {kind === 2 && (
            <g stroke="#3c3027" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
              <path d="M43 6 C49 4 56 5 61 8 L57 25 L41 24 Z" fill={`url(#omikuji-paper-${kind})`} />
              <path d="M55 17 L63 20 L60 29 L51 27 Z" fill={`url(#omikuji-shadow-${kind})`} />

              <path d="M43 29 C37 49 32 70 28 93 L34 94 C39 73 43 52 48 33 Z" fill={`url(#omikuji-shadow-${kind})`} />
              <path
                d="M40 27 C31 45 21 69 13 89 L29 95 C36 74 42 52 47 31 Z"
                fill={`url(#omikuji-paper-${kind})`}
              />
              <path
                d="M36 44 C32 54 27 66 23 76"
                fill="none"
                stroke="#4a3c32"
                strokeWidth="1.15"
                opacity="0.62"
              />
              <rect
                x="18"
                y="79"
                width="9"
                height="9"
                rx="0.8"
                transform="rotate(18 22.5 83.5)"
                fill="none"
                stroke="#c53d2f"
                strokeWidth="1.35"
                opacity="0.82"
              />

              <path d="M52 29 C58 49 64 70 69 93 L63 94 C57 73 53 52 48 33 Z" fill={`url(#omikuji-shadow-${kind})`} />
              <path
                d="M52 26 C62 44 73 68 82 88 L67 94 C59 73 53 50 47 30 Z"
                fill={`url(#omikuji-paper-${kind})`}
              />
              <path
                d="M58 44 C62 54 67 66 72 78"
                fill="none"
                stroke="#4a3c32"
                strokeWidth="1.1"
                strokeDasharray="4 3 6 3"
                opacity="0.52"
              />

              <path
                d="M42 10 L34 21 C38 29 44 35 50 38 L58 30 C53 25 48 18 42 10 Z"
                fill={`url(#omikuji-paper-${kind})`}
              />
              <path
                d="M42 18 C44 22 47 26 50 29"
                fill="none"
                stroke="#4a3c32"
                strokeWidth="1.1"
                opacity="0.6"
              />
            </g>
          )}
        </svg>
      }
    />
  );
}

export function Rope() {
  return (
    <Art
      name="rope"
      fallback={
        <svg className="art" viewBox="0 0 420 20" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="hemp-cord-wc" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#efe0b8" />
              <stop offset="0.45" stopColor="#cfa96a" />
              <stop offset="1" stopColor="#7f5c2d" />
            </linearGradient>
          </defs>
          {/* 자연스럽게 살짝 처진 수채화·먹선 삼베 줄 */}
          <path
            d="M0 7 Q210 14 420 7 L420 14 Q210 21 0 14 Z"
            fill="url(#hemp-cord-wc)"
            stroke="#3a281c"
            strokeWidth="1.4"
          />
          {/* 꼬임 결선 */}
          <path
            d="M12 7 L20 15 M28 8 L36 16 M44 8 L52 16 M60 9 L68 17 M76 9 L84 17 M92 10 L100 18 M108 10 L116 18 M124 10 L132 18 M140 11 L148 19 M156 11 L164 19 M172 11 L180 19 M188 11 L196 19 M204 11 L212 19 M220 11 L228 19 M236 11 L244 19 M252 11 L260 19 M268 11 L276 19 M284 10 L292 18 M300 10 L308 18 M316 10 L324 18 M332 9 L340 17 M348 9 L356 17 M364 8 L372 16 M380 8 L388 16 M396 7 L404 15"
            stroke="#593d20"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.65"
          />
          {/* 양끝 기둥에 감긴 매듭 */}
          <rect x="0" y="5" width="9" height="11" rx="2" fill="#b89054" stroke="#3a281c" strokeWidth="1.3" />
          <rect x="411" y="5" width="9" height="11" rx="2" fill="#b89054" stroke="#3a281c" strokeWidth="1.3" />
        </svg>
      }
    />
  );
}
