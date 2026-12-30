import { useState } from "react";
import type { LoginProvider, LoginResult, LoginStartRequest, LoginState } from "../shared/api.ts";
import { type ApiErrorCode, errorCode, postLoginStart, postLogout } from "./api.ts";
import { Dialog } from "./Dialog.tsx";
import { errorText } from "./errors.ts";
import { useMessages } from "./i18n/index.ts";
import { GoogleMark, KakaoMark } from "./Icons.tsx";
import { isInAppBrowser } from "./share/in-app.ts";

interface Props {
  login: LoginState;
  /** 로그인 화면에서 방금 돌아왔으면 그 결과 */
  result: LoginResult | undefined;
  onLoggedOut: () => void;
  onClose: () => void;
}

export function AccountDialog({ login, result, onLoggedOut, onClose }: Props) {
  const t = useMessages();
  const [over14, setOver14] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiErrorCode>();

  async function goToLogin(provider: LoginProvider, body: LoginStartRequest) {
    setBusy(true);
    setError(undefined);
    try {
      const { url } = await postLoginStart(provider, body);
      location.assign(url);
    } catch (caught) {
      setError(errorCode(caught));
      setBusy(false);
    }
  }

  async function logOut() {
    setBusy(true);
    setError(undefined);
    try {
      await postLogout();
      onLoggedOut();
    } catch (caught) {
      setError(errorCode(caught));
      setBusy(false);
    }
  }

  // 구글은 앱 안의 브라우저에서 로그인을 막는다. 눌러서 오류를 보기 전에 알려준다.
  const inApp = isInAppBrowser(navigator.userAgent);
  const unlinked = login.providers.filter((provider) => !login.linked.includes(provider));
  const googleBlocked =
    inApp && (withdrawing ? login.linked.includes("google") : unlinked.includes("google"));

  function loginButton(provider: LoginProvider, text: string, body: LoginStartRequest) {
    if (provider === "google" && inApp) return null;
    return (
      <button
        key={provider}
        type="button"
        className={`login-button ${provider}`}
        disabled={busy || (body.action === "login" && !over14)}
        onClick={() => void goToLogin(provider, body)}
      >
        {provider === "kakao" ? <KakaoMark /> : <GoogleMark />}
        <span>{text}</span>
      </button>
    );
  }

  return (
    <Dialog label={t.account.title} onClose={onClose}>
      <h2 className="options-title">{t.account.title}</h2>
      {result && !withdrawing && (
        <p className="account-result" role="status">
          {t.account.results[result]}
        </p>
      )}
      {login.linked[0] ? (
        withdrawing ? (
          <>
            <p className="account-text">{t.account.withdrawWarning}</p>
            <button
              type="button"
              className="button primary"
              disabled={busy || googleBlocked}
              onClick={() => void goToLogin(login.linked[0]!, { action: "withdraw" })}
            >
              {t.account.withdrawConfirm}
            </button>
            <button type="button" className="button" onClick={() => setWithdrawing(false)}>
              {t.account.withdrawCancel}
            </button>
          </>
        ) : (
          <>
            <p className="account-text">
              {t.account.loggedIn(
                login.linked.map((provider) => t.account.providers[provider]).join(", "),
              )}
            </p>
            {unlinked.map((provider) =>
              loginButton(provider, t.account.link[provider], { action: "link" }),
            )}
            <button type="button" className="button" disabled={busy} onClick={() => void logOut()}>
              {t.account.logOut}
            </button>
          </>
        )
      ) : (
        <>
          <p className="account-text">{t.account.benefit}</p>
          <label className="account-age">
            <input
              type="checkbox"
              checked={over14}
              onChange={(event) => setOver14(event.target.checked)}
            />
            <span>{t.account.over14}</span>
          </label>
          {login.providers.map((provider) =>
            loginButton(provider, t.account.logIn[provider], { action: "login", over14: true }),
          )}
          <p className="hint-text">{t.account.onlyNumber}</p>
        </>
      )}
      {googleBlocked && (
        <>
          <p className="hint-text">{t.account.googleInApp}</p>
          {/KAKAOTALK/i.test(navigator.userAgent) && (
            <a
              className="button"
              href={`kakaotalk://web/openExternal?url=${encodeURIComponent(location.origin)}`}
            >
              {t.account.openOutside}
            </a>
          )}
        </>
      )}
      {error && (
        <p className="account-result" role="alert">
          {errorText(error, t)}
        </p>
      )}
      {!withdrawing && (
        <>
          <button type="button" className="button" onClick={onClose}>
            {t.closeDialog}
          </button>
          <p className="account-links">
            <a href="/privacy.html">{t.privacy}</a>
            {login.linked.length > 0 && (
              <button type="button" onClick={() => setWithdrawing(true)}>
                {t.account.withdraw}
              </button>
            )}
          </p>
        </>
      )}
    </Dialog>
  );
}
