import type { ApiErrorCode } from "./api.ts";
import { errorText } from "./errors.ts";
import { useMessages } from "./i18n/index.ts";

export function LoadError({ code, onRetry }: { code: ApiErrorCode; onRetry: () => void }) {
  const t = useMessages();
  return (
    <div className="notice" role="alert">
      <p>{errorText(code, t)}</p>
      <button type="button" className="button" onClick={onRetry}>
        {code === "NETWORK" ? t.errors.reload : t.retry}
      </button>
    </div>
  );
}
