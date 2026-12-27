import { useMessages } from "../i18n/index.ts";

interface Props {
  loading: boolean;
  onReload: () => void;
}

export function OfflineScreen({ loading, onReload }: Props) {
  const t = useMessages();
  return (
    <main className="screen offline" aria-busy={loading}>
      {loading ? (
        <p>{t.loading}</p>
      ) : (
        <>
          <p role="alert">{t.errors.offline}</p>
          <button type="button" className="button" onClick={onReload}>
            {t.errors.reload}
          </button>
        </>
      )}
    </main>
  );
}
