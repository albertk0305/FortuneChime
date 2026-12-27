import { createContext, useContext } from "react";
import type { FortuneText, Language, LocalizedText } from "../../shared/fortune.ts";
import { en } from "./en.ts";
import { ko } from "./ko.ts";

export type Messages = typeof ko;

const messages: Record<Language, Messages> = { ko, en };
const STORAGE_KEY = "fc_language";

const LanguageContext = createContext<Language>("ko");
export const LanguageProvider = LanguageContext.Provider;

export function useLanguage(): Language {
  return useContext(LanguageContext);
}

export function useMessages(): Messages {
  return messages[useLanguage()];
}

/** 직접 고른 언어, 브라우저 언어 순으로 보고, 켜 둔 언어 안에서 정한다. */
export function chooseLanguage(
  enabled: readonly Language[],
  saved: string | null,
  browser: string,
): Language {
  const preferred = saved ?? (browser.toLowerCase().startsWith("ko") ? "ko" : "en");
  return enabled.find((language) => language === preferred) ?? enabled[0] ?? "ko";
}

/** 저장소가 막힌 브라우저에서도 화면은 떠야 하므로 실패를 무시한다. */
export function loadSavedLanguage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLanguage(language: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // 이번 방문에만 적용된다.
  }
}

export function localize(text: LocalizedText, language: Language): FortuneText {
  return text[language] ?? Object.values(text)[0] ?? { summary: "", detail: "" };
}
