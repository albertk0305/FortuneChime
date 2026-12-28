import { CATEGORIES, type Category, type LuckyItem } from "../../shared/fortune.ts";
import type { Stats } from "../../shared/api.ts";
import type { ApiErrorCode } from "../api.ts";
import { Mascot, Tube } from "../Art.tsx";
import { errorText } from "../errors.ts";
import { pickLanguage, useLanguage, useMessages } from "../i18n/index.ts";
import { useRandomPick } from "../random.ts";

interface Props {
  category: Category;
  drawn: readonly Category[];
  /** 오늘 하나라도 뽑은 뒤에만 있다. */
  luckyItem: LuckyItem | undefined;
  stats: Stats;
  /** 뽑기나 선택이 실패한 이유 */
  failure: ApiErrorCode | undefined;
  cookiesBlocked: boolean;
  onSelect: (category: Category) => void;
  onDraw: () => void;
  onOpen: (place: "tied" | "keeps" | "collection") => void;
}

/** 다시 뽑아도 소용없는 실패. 안내만 하고 다시 시도 버튼은 보여주지 않는다. */
const finalFailures: readonly ApiErrorCode[] = ["ALREADY_DRAWN", "ALREADY_CHOSEN", "DRAW_NOT_FOUND"];

export function MainScreen({
  category,
  drawn,
  luckyItem,
  stats,
  failure,
  cookiesBlocked,
  onSelect,
  onDraw,
  onOpen,
}: Props) {
  const t = useMessages();
  const language = useLanguage();
  const allDrawn = drawn.length === CATEGORIES.length;
  const isDrawn = drawn.includes(category);
  const canRetry = failure && !finalFailures.includes(failure) && !isDrawn && !cookiesBlocked;
  const pick = useRandomPick();
  const lucky = luckyItem && pickLanguage(luckyItem, language);

  const statsLine = [
    stats.today > 0 && t.main.drawnCount(stats.today),
    stats.lastWeekTopCategory && t.main.lastWeekTop(t.categories[stats.lastWeekTopCategory]),
  ]
    .filter(Boolean)
    .join(" · ");

  function hint(): string {
    if (cookiesBlocked) return t.errors.cookies;
    if (failure) return errorText(failure, t);
    if (allDrawn) return t.main.allDrawnHint;
    return isDrawn ? t.main.drawnHint : t.main.hint;
  }

  return (
    <main className="screen main">
      <h1 className="visually-hidden">Fortune Chime</h1>
      <div className="bubble">
        {allDrawn && <p>{t.mascot.allDrawn}</p>}
        <p>{lucky ? t.luckyItem.today(lucky) : !allDrawn && pick(t.mascot.greetings)}</p>
      </div>
      <div className="mascot">
        <Mascot expression="default" />
      </div>

      <div className="categories" role="group" aria-label={t.main.chooseCategory}>
        {CATEGORIES.map((item) => (
          <button
            key={item}
            type="button"
            className={drawn.includes(item) ? "category drawn" : "category"}
            aria-pressed={item === category}
            onClick={() => onSelect(item)}
          >
            {t.categories[item]}
            {drawn.includes(item) && <small>{t.main.tomorrow}</small>}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="tube"
        aria-label={t.main.draw(t.categories[category])}
        disabled={isDrawn || cookiesBlocked}
        onClick={onDraw}
      >
        <Tube />
      </button>

      <div className="hint" role="status">
        {hint()}
        {canRetry && (
          <button type="button" className="button" onClick={onDraw}>
            {t.retry}
          </button>
        )}
      </div>

      <nav className="places">
        <button type="button" className="button" onClick={() => onOpen("tied")}>
          {t.tied.title}
        </button>
        <button type="button" className="button" onClick={() => onOpen("keeps")}>
          {t.keeps.title}
        </button>
        <button type="button" className="button" onClick={() => onOpen("collection")}>
          {t.collection.title}
        </button>
      </nav>
      {statsLine && <p className="small-note">{statsLine}</p>}
      <p className="small-note">{t.main.cookies}</p>
    </main>
  );
}
