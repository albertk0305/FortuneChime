import { CATEGORIES, type Category } from "../../shared/fortune.ts";
import type { ApiErrorCode } from "../api.ts";
import { Mascot, Tube } from "../Art.tsx";
import { type Messages, useMessages } from "../i18n/index.ts";

export interface DrawFailure {
  category: Category;
  code: ApiErrorCode;
}

interface Props {
  category: Category;
  drawn: readonly Category[];
  failure: DrawFailure | undefined;
  onSelect: (category: Category) => void;
  onDraw: () => void;
}

function failureText(code: ApiErrorCode, t: Messages): string {
  if (code === "NO_TOKEN") return t.errors.cookies;
  if (code === "ALREADY_DRAWN") return t.errors.alreadyDrawn;
  if (code === "NETWORK") return t.errors.offline;
  return t.errors.busy;
}

export function MainScreen({ category, drawn, failure, onSelect, onDraw }: Props) {
  const t = useMessages();
  const allDrawn = drawn.length === CATEGORIES.length;
  const isDrawn = drawn.includes(category);
  const cookiesBlocked = failure?.code === "NO_TOKEN";

  function hint(): string {
    if (allDrawn) return t.main.allDrawnHint;
    return isDrawn ? t.main.drawnHint : t.main.hint;
  }

  return (
    <main className="screen main">
      <h1 className="visually-hidden">Fortune Chime</h1>
      <p className="bubble">{allDrawn ? t.mascot.allDrawn : t.mascot.greeting}</p>
      <div className="mascot">
        <Mascot />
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
        {failure ? failureText(failure.code, t) : hint()}
        {failure && !isDrawn && !cookiesBlocked && (
          <button type="button" className="button" onClick={onDraw}>
            {t.main.retry}
          </button>
        )}
      </div>
    </main>
  );
}
