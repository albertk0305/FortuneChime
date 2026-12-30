import type { Category } from "../shared/fortune.ts";

interface IconProps {
  className?: string;
}

/** 운세 종류별 신사 모티브 아이콘 (종합·연애·일·재물·건강·학업) */
export function CategoryIcon({ category, className = "icon" }: { category: Category; className?: string }) {
  switch (category) {
    case "general":
      // 신사 방울 (스즈)
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9.5 4.5h5" />
          <circle cx="12" cy="12" r="6.5" />
          <path d="M6.2 12.2h11.6" />
          <circle cx="12" cy="14.6" r="1.2" fill="currentColor" stroke="none" />
          <path d="M12 15.8v2.7" />
        </svg>
      );
    case "love":
      // 매듭 (엔무스비 / 홍실 매화)
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 19.2s-6.8-4.2-6.8-9.1a3.8 3.8 0 0 1 6.8-2.3 3.8 3.8 0 0 1 6.8 2.3c0 4.9-6.8 9.1-6.8 9.1Z" />
          <path d="M8.5 11.5c1.6 1.4 5.4 1.4 7 0" />
        </svg>
      );
    case "work":
      // 부채 (센스)
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 18.5 4.2 10.5a11 11 0 0 1 15.6 0L12 18.5Z" />
          <path d="M12 18.5V7.5" />
          <path d="M12 18.5 8.2 8.4" />
          <path d="M12 18.5l3.8-10.1" />
        </svg>
      );
    case "money":
      // 옛 금화 (코반)
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="6.5" y="3.5" width="11" height="17" rx="5.5" />
          <rect x="9.7" y="9.7" width="4.6" height="4.6" rx="0.8" />
          <path d="M9.5 7h5M9.5 17h5" />
        </svg>
      );
    case "health":
      // 표주박 / 무병장수 잎
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 4.5c2.2 0 3.3 1.4 3.3 3 0 1.4-.9 2.3-1.4 3 1.8.8 3.3 2.5 3.3 4.8a5.2 5.2 0 0 1-10.4 0c0-2.3 1.5-4 3.3-4.8-.5-.7-1.4-1.6-1.4-3 0-1.6 1.1-3 3.3-3Z" />
          <path d="M10.2 10.5h3.6" />
        </svg>
      );
    case "study":
      // 두루마리 (마키모노)
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6.5 5.5h11a2 2 0 0 1 2 2v1.5h-15V7.5a2 2 0 0 1 2-2Z" />
          <path d="M6.5 9v9.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9" />
          <path d="M9.5 13h5M9.5 16h3.5" />
        </svg>
      );
  }
}

export function PlaceIcon({ place, className = "icon" }: { place: "tied" | "keeps" | "collection"; className?: string }) {
  switch (place) {
    case "tied":
      // 묶인 운세지
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 7.5h17" />
          <path d="M9.5 7.5v2.5h5V7.5" />
          <path d="M9.5 10 8 19l4-2.2 4 2.2-1.5-9" />
        </svg>
      );
    case "keeps":
      // 오마모리 / 보관함
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 5.5 7 9.5v9.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5V9.5l-2-4H9Z" />
          <path d="M12 5.5V3.5" />
          <path d="M8.5 10.5h7" />
          <path d="M12 13.5v3.5" />
        </svg>
      );
    case "collection":
      // 고슈인초 (인장첩 / 도감)
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="5" y="4" width="14" height="16" rx="1.8" />
          <path d="M9 4v16" />
          <circle cx="14" cy="12" r="2.3" />
        </svg>
      );
  }
}

export function ActionIcon({
  action,
  className = "icon",
}: {
  action: "tie" | "keep" | "close" | "share";
  className?: string;
}) {
  switch (action) {
    case "tie":
      return <PlaceIcon place="tied" className={className} />;
    case "keep":
      return <PlaceIcon place="keeps" className={className} />;
    case "close":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
        </svg>
      );
    case "share":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 15V4.5" />
          <path d="m8 8.5 4-4 4 4" />
          <path d="M5.5 14v4.5a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V14" />
        </svg>
      );
  }
}

/** 옵션: 조절 막대 */
export function OptionsIcon({ className = "icon" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7.5h9M17.5 7.5H20M4 16.5h2.5M11 16.5h9" />
      <circle cx="15.2" cy="7.5" r="2.3" />
      <circle cx="8.8" cy="16.5" r="2.3" />
    </svg>
  );
}

/** 로그인과 계정 */
export function AccountIcon({ className = "icon" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="8.2" r="3.7" />
      <path d="M4.8 19.5c.8-3.6 3.6-5.4 7.2-5.4s6.4 1.8 7.2 5.4" />
    </svg>
  );
}

/** 카카오 로그인 버튼의 말풍선 */
export function KakaoMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M9 1.2C4.6 1.2 1 4 1 7.4c0 2.2 1.5 4.1 3.7 5.2l-.9 3.4c-.1.3.2.5.5.3l4-2.7.7.1c4.4 0 8-2.8 8-6.3S13.4 1.2 9 1.2Z"
      />
    </svg>
  );
}

/** 구글 로그인 버튼의 G. 구글이 정한 색과 모양을 바꾸지 않는다. */
export function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function ToriiMark({ className = "torii-mark" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 36 28" fill="none" aria-hidden="true">
      <path d="M2 5.5c7.5 1.8 24.5 1.8 32 0l-1.5 3.4c-7 1.3-22 1.3-29 0L2 5.5Z" fill="currentColor" />
      <rect x="6" y="11.5" width="24" height="2.6" rx="0.8" fill="currentColor" />
      <rect x="9.2" y="8.2" width="3.2" height="17.8" rx="0.8" fill="currentColor" />
      <rect x="23.6" y="8.2" width="3.2" height="17.8" rx="0.8" fill="currentColor" />
      <rect x="16.4" y="8.2" width="3.2" height="4.8" rx="0.5" fill="currentColor" />
    </svg>
  );
}
