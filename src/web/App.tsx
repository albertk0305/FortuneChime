import { useEffect, useRef, useState } from "react";
import { type Choice, type DrawResponse, LOGIN_RESULTS, type LoginResult } from "../shared/api.ts";
import { type Category, type Concept, type Language, LANGUAGES } from "../shared/fortune.ts";
import { AccountDialog } from "./AccountDialog.tsx";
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
import { AccountIcon } from "./Icons.tsx";
import { IntroOverlay } from "./IntroOverlay.tsx";
import { LanguageSwitch } from "./LanguageSwitch.tsx";
import { SoundControl } from "./SoundControl.tsx";
import {
  loadSoundSettings,
  playChimeSound,
  playDrawerSound,
  playPaperTieSound,
  playTubeRattleSound,
  saveSoundSettings,
  type SoundSettings,
  stopTubeRattleSound,
  syncBgm,
  tryUnlockBgm,
} from "./sound.ts";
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

/** 카카오에서 돌아온 결과를 읽고, 새로고침해도 다시 나오지 않게 주소에서 지운다. */
function takeLoginResult(): LoginResult | undefined {
  const value = new URLSearchParams(location.search).get("login");
  if (value === null) return undefined;
  history.replaceState(history.state, "", location.pathname);
  return LOGIN_RESULTS.find((result) => result === value);
}

const loginResultOnLoad = takeLoginResult();

export function App() {
  const { today, error, refresh } = useToday();
  const [screen, setScreen] = useState(screenFromHistory);
  const [showIntro, setShowIntro] = useState(
    () =>
      loginResultOnLoad === undefined &&
      screenFromHistory().name === "main" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [category, setCategory] = useState<Category>("general");
  const [failure, setFailure] = useState<ApiErrorCode>();
  const [savedLanguage, setSavedLanguage] = useState(loadSavedLanguage);
  const [concept, setConcept] = useState(loadSavedConcept);
  const [sound, setSound] = useState(loadSoundSettings);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const [loginResult, setLoginResult] = useState(loginResultOnLoad);
  const [showAccount, setShowAccount] = useState(loginResultOnLoad !== undefined);
  /** 결과를 받지 못한 요청. 같은 ID로 다시 보내야 서버가 뽑은 결과를 받을 수 있다. */
  const unanswered = useRef(new Map<Category, string>());

  // 서버의 답을 받기 전에 나오는 입장 화면과 오류 화면도 보는 사람의 언어로 보여준다.
  const languages = today?.languages ?? LANGUAGES;
  const language = chooseLanguage(languages, savedLanguage, navigator.language);
  const canSwitchLanguage =
    today !== undefined &&
    languages.length > 1 &&
    (screen.name === "main" || screen.name === "result");
  const login = today?.login;
  const canOpenAccount = login !== undefined && login.providers.length > 0;
  const isMember = login !== undefined && login.linked.length > 0;
  const showAccountButton = screen.name === "main" && canOpenAccount;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    syncBgm(sound);
  }, [sound]);

  useEffect(() => {
    // 브라우저가 재생을 다시 막을 수 있으므로 한 번 성공한 뒤에도 계속 듣는다.
    const unlock = () => tryUnlockBgm(soundRef.current);
    const onVisibilityChange = () => syncBgm(soundRef.current);
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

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

  function closeAccount() {
    setShowAccount(false);
    setLoginResult(undefined);
  }

  function loggedOut() {
    closeAccount();
    returnToMain();
  }

  function changeLanguage(next: Language) {
    saveLanguage(next);
    setSavedLanguage(next);
  }

  function updateSound(next: SoundSettings) {
    saveSoundSettings(next);
    setSound(next);
    syncBgm(next, true);
    if (next.muted || next.sfxVolume === 0) {
      stopTubeRattleSound();
    }
  }

  function changeConcept(next: Concept) {
    saveConcept(next);
    setConcept(next);
    playDrawerSound(sound);
  }

  function selectCategory(next: Category) {
    setCategory(next);
    setFailure(undefined);
    playDrawerSound(sound);
  }

  async function startDraw() {
    playTubeRattleSound(sound);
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
    // 누르는 순간 들려야 하므로 서버의 답을 기다리지 않는다.
    if (choice === "tie") playPaperTieSound(soundRef.current);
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

  const record = { login, onLogIn: () => setShowAccount(true) };

  function renderScreen() {
    if (screen.name === "drawing") {
      const { drawn } = screen;
      return (
        <DrawingScreen
          draw={drawn?.draw}
          onReveal={() => playChimeSound(soundRef.current)}
          onFinish={() => drawn && setScreen({ name: "result", drawn })}
        />
      );
    }
    if (screen.name === "result") {
      const { drawn } = screen;
      return (
        <ResultScreen
          {...drawn}
          kakaoKey={today?.kakaoJavascriptKey}
          onChoose={(choice) => choose(drawn, choice)}
        />
      );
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
    if (screen.name === "keeps") {
      return (
        <KeepsScreen
          kakaoKey={today?.kakaoJavascriptKey}
          onMain={() => history.back()}
          {...record}
        />
      );
    }
    if (screen.name === "collection") {
      return <CollectionScreen onMain={() => history.back()} {...record} />;
    }
    if (!today) return <OfflineScreen error={error} onReload={() => void refresh()} />;
    return (
      <MainScreen
        category={category}
        drawn={today.drawnToday.filter((item) => !unanswered.current.has(item))}
        luckyItem={today.luckyItem}
        stats={today.stats}
        nextResetAt={today.nextResetAt}
        failure={failure}
        cookiesBlocked={failure === "NO_TOKEN" || !navigator.cookieEnabled}
        onSelect={selectCategory}
        onConceptChange={changeConcept}
        onDraw={() => void startDraw()}
        onLogIn={canOpenAccount && !isMember ? () => setShowAccount(true) : undefined}
        onOpen={(name) => openPlace({ name })}
      />
    );
  }

  return (
    <LanguageProvider value={language}>
      <ConceptProvider value={concept}>
        <Backdrop place={screen.name === "tied" ? "tie" : "main"} />
        <SoundControl settings={sound} onChange={updateSound} />
        {(canSwitchLanguage || showAccountButton) && (
          <div className={canSwitchLanguage ? "top-actions with-language" : "top-actions"}>
            {canSwitchLanguage && (
              <LanguageSwitch languages={languages} onChange={changeLanguage} />
            )}
            {showAccountButton && (
              <button
                type="button"
                className={isMember ? "account-open logged-in" : "account-open"}
                aria-label={isMember ? messagesOf(language).account.title : undefined}
                onClick={() => setShowAccount(true)}
              >
                <AccountIcon />
                {!isMember && <span>{messagesOf(language).account.open}</span>}
              </button>
            )}
          </div>
        )}
        {renderScreen()}
        {canOpenAccount && showAccount && (
          <AccountDialog
            login={login}
            result={loginResult}
            onLoggedOut={loggedOut}
            onClose={closeAccount}
          />
        )}
        {showIntro && <IntroOverlay sound={sound} onDone={() => setShowIntro(false)} />}
      </ConceptProvider>
    </LanguageProvider>
  );
}
