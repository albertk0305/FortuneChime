import { useEffect, useRef, useState } from "react";
import type { Draw } from "../../shared/api.ts";
import { fetchKeeps } from "../api.ts";
import { FortuneDialog } from "../FortuneDialog.tsx";
import { useMessages } from "../i18n/index.ts";
import { KeepSlots } from "../KeepSlots.tsx";
import { LoadError } from "../LoadError.tsx";
import { ShareDialog } from "../share/ShareDialog.tsx";
import { RecordNotice, type RecordNoticeProps } from "../RecordNotice.tsx";
import { ScreenHead } from "../ScreenHead.tsx";
import { useLoad } from "../useLoad.ts";

export function KeepsScreen({
  kakaoKey,
  onMain,
  ...record
}: { kakaoKey?: string; onMain: () => void } & RecordNoticeProps) {
  const t = useMessages();
  const { data, error, reload } = useLoad(fetchKeeps);
  const [selected, setSelected] = useState<Draw>();
  const [sharing, setSharing] = useState<Draw>();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  return (
    <main className="screen keeps" aria-busy={!data && !error}>
      <ScreenHead title={t.keeps.title} headingRef={heading} onMain={onMain} />
      {data && <KeepSlots keeps={data} onSelect={setSelected} />}
      {error && <LoadError code={error} onRetry={() => void reload()} />}
      {data?.items.length === 0 && (
        <div className="notice">
          <p>{t.keeps.empty}</p>
          <button type="button" className="button" onClick={onMain}>
            {t.goDraw}
          </button>
        </div>
      )}
      <RecordNotice {...record} guest={t.keeps.notice} />
      <button type="button" className="button back-bottom" onClick={onMain}>
        {t.toMain}
      </button>
      {selected && (
        <FortuneDialog fortune={selected} onClose={() => setSelected(undefined)}>
          <button type="button" className="button primary" onClick={() => setSharing(selected)}>
            {t.share.open}
          </button>
        </FortuneDialog>
      )}
      {sharing && (
        <ShareDialog draw={sharing} kakaoKey={kakaoKey} onClose={() => setSharing(undefined)} />
      )}
    </main>
  );
}
