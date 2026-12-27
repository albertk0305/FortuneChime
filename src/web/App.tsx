import { useEffect, useRef, useState } from "react";
import type { Draw } from "../shared/api.ts";
import type { Category, Language } from "../shared/fortune.ts";
import { ApiError, createRequestId, postDraw } from "./api.ts";
import { Backdrop } from "./Art.tsx";
import { chooseLanguage, LanguageProvider, loadSavedLanguage, saveLanguage } from "./i18n/index.ts";
import { LanguageSwitch } from "./LanguageSwitch.tsx";
import { DrawingScreen } from "./screens/DrawingScreen.tsx";
import { type DrawFailure, MainScreen } from "./screens/MainScreen.tsx";
import { OfflineScreen } from "./screens/OfflineScreen.tsx";
import { ResultScreen } from "./screens/ResultScreen.tsx";
import { useToday } from "./useToday.ts";

type Screen =
  | { name: "main" }
  | { name: "drawing"; draw?: Draw }
  // 결과는 여기에만 있다. 새로고침하면 사라지고, 그러면 닫기로 처리된다.
  | { name: "result"; draw: Draw };

export function App() {
  const { today, failed, refresh } = useToday();
  const [screen, setScreen] = useState<Screen>({ name: "main" });
  const [category, setCategory] = useState<Category>("general");
  const [failure, setFailure] = useState<DrawFailure>();
  const [savedLanguage, setSavedLanguage] = useState(loadSavedLanguage);
  /** 결과를 받지 못한 요청. 같은 ID로 다시 보내야 서버가 뽑은 결과를 받을 수 있다. */
  const unanswered = useRef(new Map<Category, string>());

  const languages = today?.languages ?? ["ko"];
  const language = chooseLanguage(languages, savedLanguage, navigator.language);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  function changeLanguage(next: Language) {
    saveLanguage(next);
    setSavedLanguage(next);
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
      const draw = await postDraw({ category, requestId });
      unanswered.current.delete(category);
      setScreen({ name: "drawing", draw });
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "NETWORK";
      // 이 두 가지만 서버가 뽑았는지 알 수 없다. 나머지는 뽑지 않은 것이 확실하다.
      if (code !== "NETWORK" && code !== "INTERNAL") unanswered.current.delete(category);
      setFailure({ category, code });
      setScreen({ name: "main" });
      void refresh();
    }
  }

  function closeResult() {
    setScreen({ name: "main" });
    void refresh();
  }

  function renderScreen() {
    if (screen.name === "drawing") {
      return (
        <DrawingScreen
          draw={screen.draw}
          onFinish={(draw) => setScreen({ name: "result", draw })}
        />
      );
    }
    if (screen.name === "result") return <ResultScreen draw={screen.draw} onClose={closeResult} />;
    if (!today) return <OfflineScreen loading={!failed} onReload={() => void refresh()} />;
    return (
      <MainScreen
        category={category}
        drawn={today.drawnToday.filter((item) => !unanswered.current.has(item))}
        failure={failure}
        onSelect={selectCategory}
        onDraw={() => void startDraw()}
      />
    );
  }

  return (
    <LanguageProvider value={language}>
      <Backdrop />
      {languages.length > 1 && screen.name !== "drawing" && (
        <LanguageSwitch languages={languages} onChange={changeLanguage} />
      )}
      {renderScreen()}
    </LanguageProvider>
  );
}
