import { useEffect, useRef, useState } from "react";
import type { Choice, DrawResponse } from "../../shared/api.ts";
import type { Grade } from "../../shared/fortune.ts";
import type { ApiErrorCode } from "../api.ts";
import { type Expression, Mascot } from "../Art.tsx";
import { errorText } from "../errors.ts";
import { FortunePaper } from "../FortunePaper.tsx";
import { useMessages } from "../i18n/index.ts";
import { useRandomPick } from "../random.ts";
import { ShareDialog } from "../share/ShareDialog.tsx";

type Mood = "good" | "normal" | "bad";

const moods: Record<Grade, Mood> = {
  daikichi: "good",
  kichi: "good",
  chukichi: "good",
  shokichi: "normal",
  suekichi: "normal",
  kyo: "bad",
  daikyo: "bad",
};

const expressions: Record<Mood, Expression> = { good: "happy", normal: "default", bad: "comfort" };

interface Props extends DrawResponse {
  /** 저장에 실패하면 이유를 돌려준다. 이 화면에 남아 다시 고를 수 있다. */
  onChoose: (choice: Choice) => Promise<ApiErrorCode | undefined>;
}

export function ResultScreen({ draw, luckyItem, onChoose }: Props) {
  const t = useMessages();
  const pick = useRandomPick();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiErrorCode>();
  const [sharing, setSharing] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const mood = moods[draw.grade];

  useEffect(() => heading.current?.focus(), []);

  async function choose(choice: Choice) {
    setSaving(true);
    setError(await onChoose(choice));
    setSaving(false);
  }

  return (
    <main className="screen result">
      <FortunePaper fortune={draw} luckyItem={luckyItem} headingRef={heading} />
      <div className="comment">
        <div className="face">
          <Mascot expression={expressions[mood]} />
        </div>
        <p className="bubble">{pick(t.mascot.comments[mood])}</p>
      </div>
      <footer className="actions">
        <div className="actions-top">
          <p role="status">{error ? errorText(error, t) : t.result.notice}</p>
          <button type="button" className="button" onClick={() => setSharing(true)}>
            {t.share.open}
          </button>
        </div>
        <div className="choices">
          {(["tie", "keep", "close"] as const).map((choice) => (
            <button
              key={choice}
              type="button"
              className="button"
              disabled={saving}
              onClick={() => void choose(choice)}
            >
              {t.result[choice]}
            </button>
          ))}
        </div>
      </footer>
      {sharing && (
        <ShareDialog
          draw={draw}
          luckyItem={luckyItem}
          notice={t.share.notice}
          onClose={() => setSharing(false)}
        />
      )}
    </main>
  );
}
