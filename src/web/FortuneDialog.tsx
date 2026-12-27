import { type ReactNode, useEffect, useRef } from "react";
import type { Draw, TiedFortune } from "../shared/api.ts";
import { FortunePaper } from "./FortunePaper.tsx";
import { useMessages } from "./i18n/index.ts";

interface Props {
  fortune: TiedFortune & Partial<Draw>;
  onClose: () => void;
  children?: ReactNode;
}

/** 목록에서 고른 운세의 전체 내용. */
export function FortuneDialog({ fortune, onClose, children }: Props) {
  const t = useMessages();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="fortune-dialog"
      aria-label={`${t.categories[fortune.category]} ${t.grades[fortune.grade]}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
    >
      <div className="dialog-body">
        <FortunePaper fortune={fortune} />
        {children}
        <button type="button" className="button" onClick={onClose}>
          {t.closeDialog}
        </button>
      </div>
    </dialog>
  );
}
