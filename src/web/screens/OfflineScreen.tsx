import type { ApiErrorCode } from "../api.ts";
import { useMessages } from "../i18n/index.ts";
import { LoadError } from "../LoadError.tsx";

interface Props {
  /** 비어 있으면 아직 불러오는 중이다. */
  error: ApiErrorCode | undefined;
  onReload: () => void;
}

export function OfflineScreen({ error, onReload }: Props) {
  const t = useMessages();
  return (
    <main className="screen offline" aria-busy={!error}>
      {error ? <LoadError code={error} onRetry={onReload} /> : <p>{t.loading}</p>}
    </main>
  );
}
