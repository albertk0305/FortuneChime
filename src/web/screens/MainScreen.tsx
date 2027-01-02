import { type CSSProperties, useState } from "react";
import { CATEGORIES, type Category, type Concept, type LuckyItem } from "../../shared/fortune.ts";
import type { Stats } from "../../shared/api.ts";
import type { ApiErrorCode } from "../api.ts";
import { Mascot, mascotClass, Tube } from "../Art.tsx";
import { ConceptSwitch } from "../ConceptSwitch.tsx";
import { errorText } from "../errors.ts";
import { CategoryIcon, PlaceIcon, ToriiMark } from "../Icons.tsx";
import { pickLanguage, useLanguage, useMessages } from "../i18n/index.ts";
import { fortunePicture } from "../pictures.ts";
import { useRandomPick } from "../random.ts";

interface MainPetalSpec {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
  sway: number;
  spin: number;
  alpha: number;
  blur: number;
  tone: "pale" | "blush" | "rose";
}

// 메인 화면에서 가끔씩 한두 잎씩 천천히 흩날리는 벚꽃잎 (각 주기의 앞 28% 동안만 낙하)
const MAIN_PETALS: readonly MainPetalSpec[] = [
  { id: 1, left: 17, size: 17, duration: 38, delay: 1.0, sway: -68, spin: 310, alpha: 0.84, blur: 0, tone: "blush" },
  { id: 2, left: 80, size: 14, duration: 41, delay: 9.5, sway: -82, spin: -280, alpha: 0.78, blur: 0.4, tone: "pale" },
  { id: 3, left: 46, size: 19, duration: 39, delay: 19.0, sway: -54, spin: 340, alpha: 0.8, blur: 0.6, tone: "rose" },
  { id: 4, left: 88, size: 15, duration: 42, delay: 28.5, sway: -92, spin: -320, alpha: 0.82, blur: 0, tone: "blush" },
  { id: 5, left: 28, size: 16, duration: 40, delay: 35.0, sway: -60, spin: 260, alpha: 0.74, blur: 0.5, tone: "pale" },
];

interface Props {
  category: Category;
  drawn: readonly Category[];
  luckyItem: LuckyItem;
  stats: Stats;
  /** 다음 한국 시간 자정 */
  nextResetAt: number;
  /** 뽑기나 선택이 실패한 이유 */
  failure: ApiErrorCode | undefined;
  cookiesBlocked: boolean;
  onSelect: (category: Category) => void;
  onConceptChange: (concept: Concept) => void;
  onDraw: () => void;
  /** 로그인할 수 있는 비회원에게만 있다. */
  onLogIn: (() => void) | undefined;
  onOpen: (place: "tied" | "keeps" | "collection") => void;
}

/** 다시 뽑아도 소용없는 실패. 안내만 하고 다시 시도 버튼은 보여주지 않는다. */
const finalFailures: readonly ApiErrorCode[] = ["ALREADY_DRAWN", "ALREADY_CHOSEN", "DRAW_NOT_FOUND"];

export function MainScreen({
  category,
  drawn,
  luckyItem,
  stats,
  nextResetAt,
  failure,
  cookiesBlocked,
  onSelect,
  onConceptChange,
  onDraw,
  onLogIn,
  onOpen,
}: Props) {
  const t = useMessages();
  const language = useLanguage();
  const allDrawn = drawn.length === CATEGORIES.length;
  const isDrawn = drawn.includes(category);
  const canRetry = failure && !finalFailures.includes(failure) && !isDrawn && !cookiesBlocked;
  const pick = useRandomPick();

  // 1단계: 운세 종류 고르기("choose") -> 2단계: 운세통 뽑기("ready")
  const [step, setStep] = useState<"choose" | "ready">(() =>
    failure && !finalFailures.includes(failure) && !drawn.includes(category) ? "ready" : "choose",
  );
  const [pickedDrawn, setPickedDrawn] = useState(false);

  const inReadyStep = step === "ready" && !isDrawn && !cookiesBlocked && !allDrawn;

  const statsLine = stats.today > 0 ? t.main.drawnCount(stats.today) : undefined;

  function chooseHint(): string | undefined {
    if (cookiesBlocked) return t.errors.cookies;
    if (failure) return errorText(failure, t);
    if (allDrawn) return t.main.allDrawnHint(nextResetAt);
    if (pickedDrawn && isDrawn) return t.main.drawnHint;
    return undefined;
  }

  function readyHint(): string {
    if (failure) return errorText(failure, t);
    return t.main.hint;
  }

  function handleCategoryClick(item: Category) {
    onSelect(item);
    if (drawn.includes(item)) {
      setPickedDrawn(true);
      setStep("choose");
      return;
    }
    setPickedDrawn(false);
    if (!cookiesBlocked) {
      setStep("ready");
    }
  }

  const chooseStatus = chooseHint();

  return (
    <main className="screen main">
      <div className="main-petals" aria-hidden="true">
        {MAIN_PETALS.map((petal) => {
          const style = {
            "--left": `${petal.left}%`,
            "--size": `${petal.size}px`,
            "--dur": `${petal.duration}s`,
            "--delay": `${petal.delay}s`,
            "--sway": `${petal.sway}px`,
            "--spin": `${petal.spin}deg`,
            "--alpha": petal.alpha,
            "--blur": `${petal.blur}px`,
          } as CSSProperties;
          return (
            <svg
              key={petal.id}
              className={`main-petal ${petal.tone}`}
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

      <header className="shrine-brand">
        <ToriiMark className="torii-mark" />
        <h1>Fortune Chime</h1>
      </header>

      <ConceptSwitch onChange={onConceptChange} />

      <div className="bubble main-bubble" role="status">
        {inReadyStep ? (
          <p>{pick(t.mascot.ready)(t.categories[category])}</p>
        ) : (
          <p>{allDrawn ? t.mascot.allDrawn : pick(t.mascot.greetings)}</p>
        )}
      </div>

      <section className="main-stage">
        <div className="stage-left">
          {inReadyStep ? (
            <div className="tube-panel">
              <div className="selected-badge">
                <CategoryIcon category={category} className="icon category-icon" />
                <span>{t.main.selectedCategory(t.categories[category])}</span>
              </div>

              <button
                type="button"
                className="tube"
                aria-label={t.main.draw(t.categories[category])}
                disabled={isDrawn || cookiesBlocked}
                onClick={onDraw}
              >
                <span className="tube-aura" aria-hidden="true" />
                <Tube />
              </button>

              <div className="hint" role="status">
                <span className="hint-pill">{readyHint()}</span>
                {canRetry && (
                  <button type="button" className="button" onClick={onDraw}>
                    {t.retry}
                  </button>
                )}
              </div>

              <button
                type="button"
                className="back-category"
                onClick={() => {
                  setStep("choose");
                  setPickedDrawn(false);
                }}
              >
                ‹ {t.main.changeCategory}
              </button>
            </div>
          ) : (
            <div className="choose-panel">
              {/* 쿠키가 막히면 들어올 때마다 달라지므로 보여주지 않는다. */}
              {!cookiesBlocked && (
                <div className="lucky-card">
                  <img src={fortunePicture(luckyItem.image)} alt="" width={52} height={52} />
                  <p>
                    <small>{t.luckyItem.label}</small>
                    <strong>{pickLanguage(luckyItem, language)}</strong>
                  </p>
                </div>
              )}
              <div className="categories" role="group" aria-label={t.main.chooseCategory}>
                {CATEGORIES.map((item) => {
                  const itemDrawn = drawn.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      className={itemDrawn ? "category drawn" : "category"}
                      aria-pressed={pickedDrawn && item === category}
                      onClick={() => handleCategoryClick(item)}
                    >
                      <span className="category-label">
                        <CategoryIcon category={item} className="icon category-icon" />
                        <span>{t.categories[item]}</span>
                      </span>
                      {itemDrawn && <small>{t.main.tomorrow}</small>}
                    </button>
                  );
                })}
              </div>

              {chooseStatus && (
                <div className="hint" role="status">
                  <span className="hint-pill">{chooseStatus}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className={inReadyStep ? "stage-right ready" : "stage-right"}>
          <div className={`mascot ${mascotClass}`}>
            <Mascot expression={inReadyStep ? "happy" : "default"} />
          </div>
        </div>
      </section>

      <nav className="places">
        <button type="button" className="button place-button" onClick={() => onOpen("tied")}>
          <PlaceIcon place="tied" className="icon place-icon" />
          <span>{t.tied.title}</span>
        </button>
        <button type="button" className="button place-button" onClick={() => onOpen("keeps")}>
          <PlaceIcon place="keeps" className="icon place-icon" />
          <span>{t.keeps.title}</span>
        </button>
        <button type="button" className="button place-button" onClick={() => onOpen("collection")}>
          <PlaceIcon place="collection" className="icon place-icon" />
          <span>{t.collection.title}</span>
        </button>
      </nav>
      <div className="main-notes">
        {statsLine && <p className="small-note stats-note">{statsLine}</p>}
        {onLogIn && (
          <p className="small-note login-note">
            <button type="button" onClick={onLogIn}>
              {t.account.open}
            </button>
            {t.account.invite}
          </p>
        )}
        <p className="small-note notes-line">
          <span>{t.main.cookies}</span>
          <a href={t.privacyUrl}>{t.privacy}</a>
          <a href={t.creditsUrl}>{t.credits}</a>
        </p>
      </div>
    </main>
  );
}
