import { useCallback, useEffect, useState } from "react";
import { type ApiErrorCode, errorCode } from "./api.ts";

/** 화면에 들어올 때 한 번 불러온다. load는 렌더링마다 바뀌지 않는 함수여야 한다. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<ApiErrorCode>();

  const reload = useCallback(async () => {
    setError(undefined);
    try {
      setData(await load());
    } catch (caught) {
      setError(errorCode(caught));
    }
  }, [load]);

  useEffect(() => void reload(), [reload]);

  return { data, error, reload };
}
