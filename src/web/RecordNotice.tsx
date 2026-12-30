import type { LoginState } from "../shared/api.ts";
import { useMessages } from "./i18n/index.ts";

export interface RecordNoticeProps {
  login: LoginState | undefined;
  onLogIn: () => void;
}

/** 보관함과 도감의 기록이 어디에 남는지 알리고, 비회원에게는 로그인을 권한다. */
export function RecordNotice({ login, onLogIn, guest }: RecordNoticeProps & { guest: string }) {
  const t = useMessages();
  if (login?.linked.length) return <p className="hint-text">{t.account.saved}</p>;
  return (
    <>
      <p className="hint-text">{guest}</p>
      {login !== undefined && login.providers.length > 0 && (
        <button type="button" className="button" onClick={onLogIn}>
          {t.account.keepSafe}
        </button>
      )}
    </>
  );
}
