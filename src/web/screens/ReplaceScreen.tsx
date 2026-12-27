import { useEffect, useRef, useState } from "react";
import type { Draw } from "../../shared/api.ts";
import { type ApiErrorCode, fetchKeeps } from "../api.ts";
import { errorText } from "../errors.ts";
import { FortuneDialog } from "../FortuneDialog.tsx";
import { useMessages } from "../i18n/index.ts";
import { KeepSlots } from "../KeepSlots.tsx";
import { LoadError } from "../LoadError.tsx";
import { useLoad } from "../useLoad.ts";

interface Props {
  /** 고른 운세를 빼고 보관한다. 실패하면 이유를 돌려준다. */
  onReplace: (removed: Draw) => Promise<ApiErrorCode | undefined>;
  onCancel: () => void;
}

export function ReplaceScreen({ onReplace, onCancel }: Props) {
  const t = useMessages();
  const { data, error: loadError, reload } = useLoad(fetchKeeps);
  const [selected, setSelected] = useState<Draw>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiErrorCode>();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  function select(draw: Draw | undefined) {
    setSelected(draw);
    setError(undefined);
  }

  async function replace(removed: Draw) {
    setSaving(true);
    const failure = await onReplace(removed);
    setSaving(false);
    if (failure === "KEEP_CHANGED") {
      setSelected(undefined);
      void reload();
    }
    setError(failure);
  }

  return (
    <main className="screen keeps">
      <h1 ref={heading} tabIndex={-1} className="screen-title">
        {t.replace.title}
      </h1>
      <p role="status">{error && !selected ? errorText(error, t) : t.replace.full}</p>
      {data && <KeepSlots keeps={data} onSelect={select} />}
      {loadError && <LoadError code={loadError} onRetry={() => void reload()} />}
      <button type="button" className="button" onClick={onCancel}>
        {t.replace.cancel}
      </button>
      {selected && (
        <FortuneDialog fortune={selected} onClose={() => select(undefined)}>
          <p role="status">{error ? errorText(error, t) : t.replace.warning}</p>
          <button
            type="button"
            className="button primary"
            disabled={saving}
            onClick={() => void replace(selected)}
          >
            {t.replace.confirm}
          </button>
        </FortuneDialog>
      )}
    </main>
  );
}
