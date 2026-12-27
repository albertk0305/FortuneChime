import type { ReactNode } from "react";

// art 폴더는 비공개 레포에서 가져온다. 파일이 없으면 코드로 그린 임시 모양을 보여준다.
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

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      <Art
        name="bg-main"
        fallback={
          <svg viewBox="0 0 880 1620" preserveAspectRatio="xMidYMax slice">
            <defs>
              <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#b9cbdd" />
                <stop offset="0.55" stopColor="#dfe5ea" />
                <stop offset="0.8" stopColor="#f3dcd0" />
              </linearGradient>
            </defs>
            <rect x="-3000" width="6880" height="1620" fill="url(#sky)" />
            <circle cx="440" cy="1130" r="120" fill="#fbeee4" />
            <path d="M-3000 1300 C-1800 1080 -900 1330 100 1250 S1500 1120 3880 1290 V1620 H-3000Z" fill="#a9bccb" />
            <path d="M-3000 1420 C-1500 1340 -300 1450 600 1400 S2400 1330 3880 1430 V1620 H-3000Z" fill="#8ba3b5" />
          </svg>
        }
      />
    </div>
  );
}

export function Mascot() {
  return (
    <Art
      name="mascot-default"
      fallback={
        <svg className="art" viewBox="0 0 240 300" aria-hidden="true">
          <path d="M20 300 Q24 190 120 186 Q216 190 220 300Z" fill="#fbfaf7" />
          <path d="M92 190 L120 236 L148 190" fill="none" stroke="#c2402f" strokeWidth="9" />
          <circle cx="120" cy="106" r="82" fill="#33435c" />
          <ellipse cx="120" cy="122" rx="62" ry="58" fill="#f8e6da" />
          <path d="M58 112 Q120 50 182 112 Q150 84 120 84 Q90 84 58 112Z" fill="#33435c" />
          <circle cx="98" cy="126" r="6" fill="#26354d" />
          <circle cx="142" cy="126" r="6" fill="#26354d" />
          <path d="M108 148 Q120 158 132 148" fill="none" stroke="#26354d" strokeWidth="4" strokeLinecap="round" />
        </svg>
      }
    />
  );
}

export function Tube() {
  return (
    <Art
      name="tube"
      fallback={
        <svg className="art" viewBox="0 0 200 300" aria-hidden="true">
          <path d="M20 26 L60 8 H140 L180 26 V274 L140 292 H60 L20 274Z" fill="#a8693f" />
          <path d="M60 44 H140 V292 H60Z" fill="#bd7c4d" />
          <path d="M20 26 L60 44 V292 L20 274Z" fill="#93572f" />
          <path d="M20 26 L60 8 H140 L180 26 L140 44 H60Z" fill="#d19a6b" />
          <ellipse cx="100" cy="26" rx="17" ry="6" fill="#3d2414" />
          <path d="M20 70 L60 88 H140 L180 70 V84 L140 102 H60 L20 84Z" fill="#c2402f" />
          <path d="M20 230 L60 248 H140 L180 230 V244 L140 262 H60 L20 244Z" fill="#c2402f" />
        </svg>
      }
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
            <rect x="4" y="2" width="52" height="296" rx="8" fill="#ecd2a6" />
            <rect x="4" y="2" width="52" height="22" rx="8" fill="#c2402f" />
          </svg>
        }
      />
      <span>{number}</span>
    </div>
  );
}

export function Paper() {
  return <Art name="paper" fallback={<div className="paper-fallback" />} />;
}
