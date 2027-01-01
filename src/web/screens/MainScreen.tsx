import { useState } from "react";
import { CATEGORIES, type Category, type Concept, type LuckyItem } from "../../shared/fortune.ts";
import type { Stats } from "../../shared/api.ts";
import type { ApiErrorCode } from "../api.ts";
import { Mascot, Tube } from "../Art.tsx";
import { ConceptSwitch } from "../ConceptSwitch.tsx";
import { errorText } from "../errors.ts";
import { CategoryIcon, PlaceIcon, ToriiMark } from "../Icons.tsx";
import { pickLanguage, useLanguage, useMessages } from "../i18n/index.ts";
import { fortunePicture } from "../pictures.ts";
import { useRandomPick } from "../random.ts";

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

  const statsLine = [
    stats.today > 0 && t.main.drawnCount(stats.today),
    stats.lastWeekTopCategory && t.main.lastWeekTop(t.categories[stats.lastWeekTopCategory]),
  ]
    .filter(Boolean)
    .join(" · ");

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
      <header className="shrine-brand">
        <ToriiMark className="torii-mark" />
        <span className="brand-mikuji" aria-hidden="true">
          みくじ ·
        </span>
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
          <div className="mascot">
            <Mascot expression="default" />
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
