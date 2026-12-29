import type { Ref } from "react";
import type { Draw, TiedFortune } from "../shared/api.ts";
import { GRADE_HANJA, type LuckyItem } from "../shared/fortune.ts";
import { useFortuneText } from "./concept.ts";
import { NewYearFrame, Paper } from "./Art.tsx";
import { ActionIcon } from "./Icons.tsx";
import { pickLanguage, useLanguage, useMessages } from "./i18n/index.ts";
import { fortunePicture } from "./pictures.ts";

interface Props {
  /** 묶인 운세에는 번호와 날짜, 새해 표시가 없다. */
  fortune: TiedFortune & Partial<Draw>;
  /** 뽑은 직후에만 보여준다. */
  luckyItem?: LuckyItem;
  headingRef?: Ref<HTMLHeadingElement>;
}

/** 바로 옆에 꽃이나 차의 이름이 있으므로 화면 낭독기에는 읽히지 않게 한다. */
function FlowerImage({ name }: { name?: string }) {
  const src = fortunePicture(name);
  return src && <img className="flower-image" src={src} alt="" width={84} height={84} />;
}

export function FortunePaper({ fortune, luckyItem, headingRef }: Props) {
  const t = useMessages();
  const language = useLanguage();
  const { summary, meaning, image, source, detail } = useFortuneText(fortune.text);
  const kind = [t.categories[fortune.category]];
  if (fortune.number !== undefined) kind.push(t.number(fortune.number));

  return (
    <article className="paper">
      <Paper />
      <div className="paper-text">
        {fortune.newYear && <p className="new-year-label">{t.newYear}</p>}
        <p className="paper-kind">{kind.join(" · ")}</p>
        <div className="grade-band">
          <h2 ref={headingRef} tabIndex={-1} className={`grade ${fortune.grade}`}>
            <span className="grade-hanja" lang="ko-Hani" aria-hidden="true">
              {GRADE_HANJA[fortune.grade]}
            </span>
            <span className="grade-name">{t.grades[fortune.grade]}</span>
          </h2>
        </div>
        <div className="paper-divider" aria-hidden="true">
          <span />
        </div>
        {meaning ? (
          <div className="flower">
            <FlowerImage name={image} />
            <div>
              <p className="summary flower-name">{summary}</p>
              <p className="flower-meaning">{meaning}</p>
            </div>
          </div>
        ) : (
          <p className="summary">{summary}</p>
        )}
        {source && <p className="source">{source}</p>}
        <p className="detail">{detail}</p>
        {luckyItem && (
          <p className="lucky">
            <ActionIcon action="chime" className="icon lucky-icon" />
            <span>
              {t.luckyItem.label} <strong>{pickLanguage(luckyItem, language)}</strong>
            </span>
          </p>
        )}
      </div>
      {fortune.newYear && <NewYearFrame />}
    </article>
  );
}
