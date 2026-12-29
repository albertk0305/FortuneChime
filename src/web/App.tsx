import { useEffect, useRef, useState } from "react";
import type { Choice, DrawResponse } from "../shared/api.ts";
import type { Category, Concept, Language } from "../shared/fortune.ts";
import { type ApiErrorCode, createRequestId, errorCode, postChoice, postDraw } from "./api.ts";
import { Backdrop } from "./Art.tsx";
import { ConceptProvider, loadSavedConcept, saveConcept } from "./concept.ts";
import {
  chooseLanguage,
  LanguageProvider,
  loadSavedLanguage,
  messagesOf,
  saveLanguage,
} from "./i18n/index.ts";
import { OptionsIcon } from "./Icons.tsx";
import { IntroOverlay } from "./IntroOverlay.tsx";
import { LanguageSwitch } from "./LanguageSwitch.tsx";
import { OptionsDialog } from "./OptionsDialog.tsx";
import { CollectionScreen } from "./screens/CollectionScreen.tsx";
import { DrawingScreen } from "./screens/DrawingScreen.tsx";
import { KeepsScreen } from "./screens/KeepsScreen.tsx";
import { MainScreen } from "./screens/MainScreen.tsx";
import { OfflineScreen } from "./screens/OfflineScreen.tsx";
import { ReplaceScreen } from "./screens/ReplaceScreen.tsx";
import { ResultScreen } from "./screens/ResultScreen.tsx";
import { TiedScreen } from "./screens/TiedScreen.tsx";
import { useToday } from "./useToday.ts";

type Screen =
  | { name: "main" }
  | { name: "drawing"; drawn?: DrawResponse }
  // 결과는 여기에만 있다. 새로고침하면 사라지고, 그러면 닫기로 처리된다.
  | { name: "result" | "replace"; drawn: DrawResponse }
  | { name: "tied"; justTiedId?: string }
  | { name: "keeps" | "collection" };

/** 묶는 곳, 보관함, 도감만 방문 기록에 남겨 휴대폰의 뒤로 가기로 메인에 돌아오게 한다. */
function screenFromHistory(): Screen {
  const place: unknown = history.state?.place;
  return place === "tied" || place === "keeps" || place === "collection"
    ? { name: place }
    : { name: "main" };
}

export function App() {
  const { today, error, refresh } = useToday();
  const [screen, setScreen] = useState(screenFromHistory);
  const [showIntro, setShowIntro] = useState(
    () =>
      screenFromHistory().name === "main" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [category, setCategory] = useState<Category>("general");
  const [failure, setFailure] = useState<ApiErrorCode>();
  const [savedLanguage, setSavedLanguage] = useState(loadSavedLanguage);
  const [concept, setConcept] = useState(loadSavedConcept);
  const [showOptions, setShowOptions] = useState(false);
  /** 결과를 받지 못한 요청. 같은 ID로 다시 보내야 서버가 뽑은 결과를 받을 수 있다. */
  const unanswered = useRef(new Map<Category, string>());

  const languages = today?.languages ?? ["ko"];
  const language = chooseLanguage(languages, savedLanguage, navigator.language);
  const canSwitchLanguage =
    languages.length > 1 && (screen.name === "main" || screen.name === "result");
  const canOpenOptions = screen.name === "main" && today !== undefined;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const onPopState = () => {
      setScreen(screenFromHistory());
      setFailure(undefined);
      void refresh();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [refresh]);

  function openPlace(next: Extract<Screen, { name: "tied" | "keeps" | "collection" }>) {
    history.pushState({ place: next.name }, "");
    setScreen(next);
    window.scrollTo(0, 0);
  }

  function returnToMain(reason?: ApiErrorCode) {
    setFailure(reason);
    setScreen({ name: "main" });
    void refresh();
  }

  function changeLanguage(next: Language) {
    saveLanguage(next);
    setSavedLanguage(next);
  }

  function changeConcept(next: Concept) {
    saveConcept(next);
    setConcept(next);
  }

  function selectCategory(next: Category) {
    setCategory(next);
    setFailure(undefined);
  }

  async function startDraw() {
    const requestId = unanswered.current.get(category) ?? createRequestId();
    unanswered.current.set(category, requestId);
    setFailure(undefined);
    setScreen({ name: "drawing" });

    try {
      const drawn = await postDraw({ category, requestId, concept });
      unanswered.current.delete(category);
      setScreen({ name: "drawing", drawn });
    } catch (caught) {
      const code = errorCode(caught);
      // 이 두 가지만 서버가 뽑았는지 알 수 없다. 나머지는 뽑지 않은 것이 확실하다.
      if (code !== "NETWORK" && code !== "INTERNAL") unanswered.current.delete(category);
      returnToMain(code);
    }
  }

  /** 저장에 실패해 화면에 남아야 하면 이유를 돌려준다. */
  async function choose(
    drawn: DrawResponse,
    choice: Choice,
    replaceDrawId?: string,
  ): Promise<ApiErrorCode | undefined> {
    const { draw } = drawn;
    if (choice === "close") {
      // 저장하지 못해도 서버는 선택이 없는 운세를 닫기로 센다.
      postChoice(draw.id, { choice }).catch(() => {});
      returnToMain();
      return undefined;
    }
    try {
      await postChoice(draw.id, { choice, replaceDrawId });
    } catch (caught) {
      const code = errorCode(caught);
      if (code === "KEEP_FULL") {
        setScreen({ name: "replace", drawn });
        return undefined;
      }
      if (code === "ALREADY_CHOSEN" || code === "DRAW_NOT_FOUND") {
        returnToMain(code);
        return undefined;
      }
      return code;
    }
    openPlace(choice === "tie" ? { name: "tied", justTiedId: draw.id } : { name: "keeps" });
    return undefined;
  }

  function renderScreen() {
    if (screen.name === "drawing") {
      const { drawn } = screen;
      return (
        <DrawingScreen
          draw={drawn?.draw}
          onFinish={() => drawn && setScreen({ name: "result", drawn })}
        />
      );
    }
    if (screen.name === "result") {
      const { drawn } = screen;
      return <ResultScreen {...drawn} onChoose={(choice) => choose(drawn, choice)} />;
    }
    if (screen.name === "replace") {
      return (
        <ReplaceScreen
          onReplace={(removed) => choose(screen.drawn, "keep", removed.id)}
          onCancel={() => setScreen({ name: "result", drawn: screen.drawn })}
        />
      );
    }
    if (screen.name === "tied") {
      return <TiedScreen justTiedId={screen.justTiedId} onMain={() => history.back()} />;
    }
    if (screen.name === "keeps") return <KeepsScreen onMain={() => history.back()} />;
    if (screen.name === "collection") return <CollectionScreen onMain={() => history.back()} />;
    if (!today) return <OfflineScreen error={error} onReload={() => void refresh()} />;
    return (
      <MainScreen
        category={category}
        drawn={today.drawnToday.filter((item) => !unanswered.current.has(item))}
        luckyItem={today.luckyItem}
        stats={today.stats}
        failure={failure}
        cookiesBlocked={failure === "NO_TOKEN" || !navigator.cookieEnabled}
        onSelect={selectCategory}
        onDraw={() => void startDraw()}
        onOpen={(name) => openPlace({ name })}
      />
    );
  }

  return (
    <LanguageProvider value={language}>
      <ConceptProvider value={concept}>
        <Backdrop place={screen.name === "tied" ? "tie" : "main"} />
        {(canSwitchLanguage || canOpenOptions) && (
          <div className={canSwitchLanguage ? "top-actions with-language" : "top-actions"}>
            {canSwitchLanguage && (
              <LanguageSwitch languages={languages} onChange={changeLanguage} />
            )}
            {canOpenOptions && (
              <button
                type="button"
                className="options-open"
                aria-label={messagesOf(language).options.title}
                onClick={() => setShowOptions(true)}
              >
                <OptionsIcon />
              </button>
            )}
          </div>
        )}
        {renderScreen()}
        {canOpenOptions && showOptions && (
          <OptionsDialog onConceptChange={changeConcept} onClose={() => setShowOptions(false)} />
        )}
        {showIntro && <IntroOverlay onDone={() => setShowIntro(false)} />}
      </ConceptProvider>
    </LanguageProvider>
  );
}
