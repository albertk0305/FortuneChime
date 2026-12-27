import { useCallback, useEffect, useState } from "react";
import type { StateResponse } from "../shared/api.ts";
import { type ApiErrorCode, errorCode, fetchState } from "./api.ts";

/** 기기 시계가 틀려도 쉬지 않고 요청하지 않게 하는 최소 간격. */
const MIN_REFRESH_MS = 30_000;

/** 오늘 뽑은 종류. 자정이 지나거나 화면으로 돌아오면 새로 받는다. */
export function useToday() {
  const [today, setToday] = useState<StateResponse>();
  const [error, setError] = useState<ApiErrorCode>();

  const refresh = useCallback(async () => {
    try {
      setToday(await fetchState());
      setError(undefined);
    } catch (caught) {
      setError(errorCode(caught));
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  useEffect(() => {
    if (!today) return;
    const delay = Math.max(today.nextResetAt - Date.now(), MIN_REFRESH_MS);
    const timer = setTimeout(() => void refresh(), delay);
    return () => clearTimeout(timer);
  }, [today, refresh]);

  return { today, error, refresh };
}
