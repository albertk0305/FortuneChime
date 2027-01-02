import { useEffect, useRef, useState } from "react";
import type { CollectedFortune } from "../../shared/api.ts";
import { CATEGORIES, type Category, CONCEPTS, FORTUNES_PER_CATEGORY } from "../../shared/fortune.ts";
import { fetchCollection } from "../api.ts";
import { CategoryIcon } from "../Icons.tsx";
import { pickLanguage, useLanguage, useMessages } from "../i18n/index.ts";
import { LoadError } from "../LoadError.tsx";
import { RecordNotice, type RecordNoticeProps } from "../RecordNotice.tsx";
import { ScreenHead } from "../ScreenHead.tsx";
import { useLoad } from "../useLoad.ts";

const NUMBERS = Array.from({ length: FORTUNES_PER_CATEGORY }, (_, index) => index + 1);
const TOTAL = CATEGORIES.length * FORTUNES_PER_CATEGORY;

function countIn(item: CollectedFortune, month: string): number {
  if (month) return item.counts[month] ?? 0;
  return Object.values(item.counts).reduce((sum, count) => sum + count, 0);
}

export function CollectionScreen({
  onMain,
  ...record
}: { onMain: () => void } & RecordNoticeProps) {
  const t = useMessages();
  const language = useLanguage();
  const { data, error, reload } = useLoad(fetchCollection);
  const [category, setCategory] = useState<Category>("general");
  /** YYYY-MM. 비어 있으면 전체 기간 */
  const [month, setMonth] = useState("");
  const [selected, setSelected] = useState<number>();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  const items = data?.items ?? [];
  const months = [...new Set(items.flatMap((item) => Object.keys(item.counts)))].sort().reverse();
  const found = items.filter((item) => countIn(item, month) > 0);
  const byNumber = new Map(
    found.filter((item) => item.category === category).map((item) => [item.number, item]),
  );
  const chosen = selected === undefined ? undefined : byNumber.get(selected);
  const progressRatio = Math.min(100, Math.round((found.length / TOTAL) * 100));

  return (
    <main className="screen collection" aria-busy={!data && !error}>
      <ScreenHead title={t.collection.title} headingRef={heading} onMain={onMain} />
      {error && <LoadError code={error} onRetry={() => void reload()} />}
      {data && (
        <>
          <div className="collection-top">
            <div className="collection-progress">
              <p>{t.collection.progress(found.length, TOTAL)}</p>
              <div className="progress-track" aria-hidden="true">
                <div className="progress-fill" style={{ width: `${progressRatio}%` }} />
              </div>
            </div>
            <select
              aria-label={t.collection.period}
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            >
              <option value="">{t.collection.all}</option>
              {months.map((value) => (
                <option key={value} value={value}>
                  {t.collection.month(Number(value.slice(0, 4)), Number(value.slice(5)))}
                </option>
              ))}
            </select>
          </div>
          <div className="categories" role="group" aria-label={t.main.chooseCategory}>
            {CATEGORIES.map((item) => (
              <button
                key={item}
                type="button"
                className="category"
                aria-pressed={item === category}
                onClick={() => {
                  setCategory(item);
                  setSelected(undefined);
                }}
              >
                <span className="category-label">
                  <CategoryIcon category={item} className="icon category-icon" />
                  <span>{t.categories[item]}</span>
                </span>
              </button>
            ))}
          </div>
          <ol className="cells">
            {NUMBERS.map((number) => {
              const item = byNumber.get(number);
              return (
                <li key={number}>
                  {item ? (
                    <button
                      type="button"
                      className="cell"
                      aria-pressed={number === selected}
                      onClick={() => setSelected(number)}
                    >
                      <span>{t.number(number)}</span>
                      <strong className={item.grade}>{t.gradesShort[item.grade]}</strong>
                      <span className="cell-count">{t.collection.count(countIn(item, month))}</span>
                    </button>
                  ) : (
                    <div className="cell empty" role="img" aria-label={t.collection.notFound(number)}>
                      <span>{t.number(number)}</span>
                      <strong>?</strong>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="collected" role="status">
            {chosen ? (
              <>
                <span className="collected-meta">
                  {t.number(chosen.number)} · {t.grades[chosen.grade]}
                </span>
                {/* 여러 콘셉트로 뽑은 번호는 콘셉트마다 한 줄씩 나온다. */}
                {CONCEPTS.map((concept) => {
                  const lines = chosen.summary[concept];
                  return lines && <strong key={concept}>{pickLanguage(lines, language)}</strong>;
                })}
              </>
            ) : (
              <span>{items.length === 0 ? t.collection.empty : t.collection.choose}</span>
            )}
          </div>
        </>
      )}
      <RecordNotice {...record} guest={t.collection.notice} />
      <button type="button" className="button back-bottom" onClick={onMain}>
        {t.toMain}
      </button>
    </main>
  );
}
