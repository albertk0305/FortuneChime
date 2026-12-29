import { createContext, useContext } from "react";
import { type Concept, CONCEPTS, type FortuneText, type LocalizedText } from "../shared/fortune.ts";
import { pickLanguage, useLanguage } from "./i18n/index.ts";

const STORAGE_KEY = "fc_concept";

const ConceptContext = createContext<Concept>(CONCEPTS[0]);
export const ConceptProvider = ConceptContext.Provider;

/** 다음에 뽑을 운세의 콘셉트 */
export function useConcept(): Concept {
  return useContext(ConceptContext);
}

/** 고른 언어로 된 문구. 콘셉트는 뽑을 때 정해져 있다. */
export function useFortuneText(text: LocalizedText): FortuneText {
  return pickLanguage(text, useLanguage()) ?? { summary: "", detail: "" };
}

/** 저장된 적이 없거나 없어진 콘셉트면 기본값을 쓴다. */
export function parseConcept(saved: string | null): Concept {
  return CONCEPTS.find((concept) => concept === saved) ?? CONCEPTS[0];
}

/** 저장소가 막힌 브라우저에서도 화면은 떠야 하므로 실패를 무시한다. */
export function loadSavedConcept(): Concept {
  try {
    return parseConcept(localStorage.getItem(STORAGE_KEY));
  } catch {
    return CONCEPTS[0];
  }
}

export function saveConcept(concept: Concept): void {
  try {
    localStorage.setItem(STORAGE_KEY, concept);
  } catch {
    // 이번 방문에만 적용된다.
  }
}
