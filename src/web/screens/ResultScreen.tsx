import { useEffect, useRef } from "react";
import type { Draw } from "../../shared/api.ts";
import { Paper } from "../Art.tsx";
import { localize, useLanguage, useMessages } from "../i18n/index.ts";

interface Props {
  draw: Draw;
  onClose: () => void;
}

export function ResultScreen({ draw, onClose }: Props) {
  const t = useMessages();
  const { summary, detail } = localize(draw.text, useLanguage());
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  return (
    <main className="screen result">
      <article className="paper">
        <Paper />
        <div className="paper-text">
          <p className="paper-kind">
            {t.categories[draw.category]} · {t.number(draw.number)}
          </p>
          <h1 ref={heading} tabIndex={-1} className={`grade ${draw.grade}`}>
            {t.grades[draw.grade]}
          </h1>
          <p className="summary">{summary}</p>
          <p className="detail">{detail}</p>
        </div>
      </article>
      <footer className="actions">
        <p>{t.result.notice}</p>
        <button type="button" className="button primary" onClick={onClose}>
          {t.result.close}
        </button>
      </footer>
    </main>
  );
}
