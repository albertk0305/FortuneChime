import type { ReactNode } from "react";
import type { Draw, TiedFortune } from "../shared/api.ts";
import { Dialog } from "./Dialog.tsx";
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
  return (
    <Dialog
      label={`${t.categories[fortune.category]} ${t.grades[fortune.grade]}`}
      onClose={onClose}
    >
      <FortunePaper fortune={fortune} />
      {children}
      <button type="button" className="button" onClick={onClose}>
        {t.closeDialog}
      </button>
    </Dialog>
  );
}
