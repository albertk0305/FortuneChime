import type { Ref } from "react";
import { useMessages } from "./i18n/index.ts";

interface Props {
  title: string;
  headingRef: Ref<HTMLHeadingElement>;
  onMain: () => void;
}

/** 휴대폰에서는 아래 버튼이 화면 밖으로 밀리므로, 돌아가는 버튼을 소리 버튼 맞은편에 고정한다. 넓은 창에서는 아래 버튼을 쓴다. */
export function ScreenHead({ title, headingRef, onMain }: Props) {
  const t = useMessages();
  return (
    <>
      <button type="button" className="back-top" aria-label={t.toMain} onClick={onMain}>
        {t.toMainShort}
      </button>
      <h1 ref={headingRef} tabIndex={-1} className="screen-title">
        {title}
      </h1>
    </>
  );
}
