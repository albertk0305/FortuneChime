import type { Ref } from "react";
import type { Draw, TiedFortune } from "../shared/api.ts";
import { NewYearFrame, Paper } from "./Art.tsx";
import { localize, useLanguage, useMessages } from "./i18n/index.ts";

interface Props {
  /** 묶인 운세에는 번호와 날짜, 새해 표시가 없다. */
  fortune: TiedFortune & Partial<Draw>;
  headingRef?: Ref<HTMLHeadingElement>;
}

export function FortunePaper({ fortune, headingRef }: Props) {
  const t = useMessages();
  const { summary, source, detail } = localize(fortune.text, useLanguage());
  const kind = [t.categories[fortune.category]];
  if (fortune.number !== undefined) kind.push(t.number(fortune.number));

  return (
    <article className="paper">
      <Paper />
      <div className="paper-text">
        {fortune.newYear && <p className="new-year-label">{t.newYear}</p>}
        <p className="paper-kind">{kind.join(" · ")}</p>
        <h2 ref={headingRef} tabIndex={-1} className={`grade ${fortune.grade}`}>
          {t.grades[fortune.grade]}
        </h2>
        <p className="summary">{summary}</p>
        {source && <p className="source">{source}</p>}
        <p className="detail">{detail}</p>
      </div>
      {fortune.newYear && <NewYearFrame />}
    </article>
  );
}
