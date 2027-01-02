import { useEffect, useRef, useState } from "react";
import type { TiedFortune } from "../../shared/api.ts";
import { fetchTied } from "../api.ts";
import { Knot, Rope } from "../Art.tsx";
import { FortuneDialog } from "../FortuneDialog.tsx";
import { useMessages } from "../i18n/index.ts";
import { LoadError } from "../LoadError.tsx";
import { ScreenHead } from "../ScreenHead.tsx";
import { useLoad } from "../useLoad.ts";

const ROPES = 4;
const KNOTS_PER_ROPE = 5;

interface Props {
  /** 방금 묶은 내 운세. 본인 화면에서만 잠깐 강조한다. */
  justTiedId: string | undefined;
  onMain: () => void;
}

export function TiedScreen({ justTiedId, onMain }: Props) {
  const t = useMessages();
  const { data, error, reload } = useLoad(fetchTied);
  const [selected, setSelected] = useState<TiedFortune>();
  const heading = useRef<HTMLHeadingElement>(null);
  const items = data?.items ?? [];

  useEffect(() => heading.current?.focus(), []);

  return (
    <main className="screen tied" aria-busy={!data && !error}>
      <ScreenHead title={t.tied.title} headingRef={heading} onMain={onMain} />

      <div className="ropes">
        {Array.from({ length: ROPES }, (_, rope) => (
          <div key={rope} className="rope-row">
            <div className="rope">
              <Rope />
            </div>
            {items.slice(rope * KNOTS_PER_ROPE, (rope + 1) * KNOTS_PER_ROPE).map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={item.id === justTiedId ? "knot mine" : "knot"}
                onClick={() => setSelected(item)}
              >
                <span className="knot-text">
                  <span>{t.categories[item.category]}</span>
                  <strong className={`grade-text ${item.grade}`}>{t.gradesShort[item.grade]}</strong>
                </span>
                <span className="knot-visual">
                  <Knot variant={rope * KNOTS_PER_ROPE + index} />
                </span>
                {item.id === justTiedId && <span className="visually-hidden">{t.tied.mine}</span>}
              </button>
            ))}
          </div>
        ))}
      </div>

      {error && <LoadError code={error} onRetry={() => void reload()} />}
      {data && items.length === 0 && (
        <div className="notice">
          <p>{t.tied.empty}</p>
          <button type="button" className="button primary" onClick={onMain}>
            {t.goDraw}
          </button>
        </div>
      )}

      <div className="tied-footer">
        <button type="button" className="button back-bottom" onClick={onMain}>
          {t.toMain}
        </button>
        {data && <p className="tied-count">{t.tied.weeklyCount(data.weeklyCount)}</p>}
      </div>

      {selected && <FortuneDialog fortune={selected} onClose={() => setSelected(undefined)} />}
    </main>
  );
}
