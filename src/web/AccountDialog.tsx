import { useState } from "react";
import type { LoginResult, LoginStartRequest, LoginState } from "../shared/api.ts";
import { type ApiErrorCode, errorCode, postLoginStart, postLogout } from "./api.ts";
import { Dialog } from "./Dialog.tsx";
import { errorText } from "./errors.ts";
import { useMessages } from "./i18n/index.ts";
import { KakaoMark } from "./Icons.tsx";

interface Props {
  login: LoginState;
  /** 카카오 로그인 화면에서 방금 돌아왔으면 그 결과 */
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

  async function goToKakao(body: LoginStartRequest) {
    setBusy(true);
    setError(undefined);
    try {
      const { url } = await postLoginStart(body);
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

  return (
    <Dialog label={t.account.title} onClose={onClose}>
      <h2 className="options-title">{t.account.title}</h2>
      {result && !withdrawing && (
        <p className="account-result" role="status">
          {t.account.results[result]}
        </p>
      )}
      {login.current ? (
        withdrawing ? (
          <>
            <p className="account-text">{t.account.withdrawWarning}</p>
            <button
              type="button"
              className="button primary"
              disabled={busy}
              onClick={() => void goToKakao({ action: "withdraw" })}
            >
              {t.account.withdrawConfirm}
            </button>
            <button type="button" className="button" onClick={() => setWithdrawing(false)}>
              {t.account.withdrawCancel}
            </button>
          </>
        ) : (
          <>
            <p className="account-text">{t.account.loggedIn(t.account.providers[login.current])}</p>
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
          <button
            type="button"
            className="kakao-login"
            disabled={!over14 || busy}
            onClick={() => void goToKakao({ action: "login", over14: true })}
          >
            <KakaoMark />
            <span>{t.account.kakao}</span>
          </button>
          <p className="hint-text">{t.account.onlyNumber}</p>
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
            {login.current && (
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
