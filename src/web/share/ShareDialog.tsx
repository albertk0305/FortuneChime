import { useEffect, useMemo, useState } from "react";
import type { Draw } from "../../shared/api.ts";
import type { LuckyItem } from "../../shared/fortune.ts";
import { useFortuneText } from "../concept.ts";
import { Dialog } from "../Dialog.tsx";
import { pickLanguage, useLanguage, useMessages } from "../i18n/index.ts";
import { drawCard } from "./card.ts";
import { isInAppBrowser } from "./in-app.ts";

interface Card {
  file: File;
  /** 앱 안의 브라우저에서도 길게 눌러 저장할 수 있게 data 주소로 보여준다. */
  src: string;
}

interface Props {
  draw: Draw;
  luckyItem?: LuckyItem;
  /** 카드가 준비된 뒤 보여줄 안내 */
  notice?: string;
  onClose: () => void;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * PC에서는 공유 창 대신 이미지를 바로 복사한다.
 * Windows 공유 창은 카카오톡 등에 파일만 복사해 주는데, 채팅창에 붙여넣어지지 않는다.
 */
function canCopyImage(): boolean {
  return (
    window.matchMedia("(pointer: fine)").matches &&
    typeof ClipboardItem !== "undefined" &&
    navigator.clipboard?.write !== undefined
  );
}

export function ShareDialog({ draw, luckyItem, notice, onClose }: Props) {
  const t = useMessages();
  const language = useLanguage();
  const text = useFortuneText(draw.text);
  const [card, setCard] = useState<Card>();
  const [message, setMessage] = useState<string>();
  const [failed, setFailed] = useState(false);
  const inApp = isInAppBrowser(navigator.userAgent);
  const canCopy = !inApp && canCopyImage();
  const canShare = card !== undefined && navigator.canShare?.({ files: [card.file] }) === true;

  const content = useMemo(
    () => ({
      ...text,
      grade: draw.grade,
      kind: `${t.categories[draw.category]} · ${t.number(draw.number)}`,
      gradeName: t.grades[draw.grade],
      luckyItem: luckyItem && `${t.luckyItem.label} · ${pickLanguage(luckyItem, language)}`,
      date: draw.drawDate.replaceAll("-", "."),
      newYear: draw.newYear ? t.newYear : undefined,
      site: location.host,
    }),
    [draw, text, luckyItem, language, t],
  );

  // 공유 창은 버튼을 누른 직후에만 열 수 있어서 이미지를 미리 만들어 둔다.
  useEffect(() => {
    let current = true;
    async function make() {
      const blob = await drawCard(content);
      const src = await readAsDataUrl(blob);
      const file = new File([blob], `fortune-chime-${draw.drawDate}.png`, { type: blob.type });
      if (current) setCard({ file, src });
    }
    make().catch(() => {
      if (current) setFailed(true);
    });
    return () => {
      current = false;
    };
  }, [content, draw.drawDate]);

  async function share(file: File) {
    setMessage(undefined);
    try {
      // 제목이나 글을 함께 넘기면 이미지를 빼고 글만 보내는 앱이 있다. 주소는 이미지에 적혀 있다.
      await navigator.share({ files: [file] });
    } catch (error) {
      // 공유 창을 그냥 닫은 것은 실패가 아니다.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setMessage(t.share.failed);
      }
    }
  }

  async function copyImage(file: File) {
    setMessage(undefined);
    try {
      await navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]);
      setMessage(t.share.imageCopied);
    } catch {
      setMessage(t.share.copyFailed);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.origin);
      setMessage(t.share.copied);
    } catch {
      setMessage(location.origin);
    }
  }

  function status(): string | undefined {
    if (message) return message;
    if (failed) return t.share.makeFailed;
    if (!card) return t.share.making;
    return inApp ? t.share.holdToSave : notice;
  }

  return (
    <Dialog label={t.share.title} onClose={onClose}>
      <div className="share-card" aria-busy={!card && !failed}>
        {card && (
          <img
            src={card.src}
            alt={[content.newYear, content.kind, content.gradeName, content.summary, content.meaning]
              .filter(Boolean)
              .join(", ")}
          />
        )}
      </div>
      <p role="status" className="hint-text">
        {status()}
      </p>
      {card && canCopy && (
        <button type="button" className="button primary" onClick={() => void copyImage(card.file)}>
          {t.share.copyImage}
        </button>
      )}
      {card && canShare && !canCopy && (
        <button type="button" className="button primary" onClick={() => void share(card.file)}>
          {t.share.send}
        </button>
      )}
      <div className="share-actions">
        {card && !inApp && (
          <a className="button" href={card.src} download={card.file.name}>
            {t.share.save}
          </a>
        )}
        <button type="button" className="button" onClick={() => void copyLink()}>
          {t.share.copyLink}
        </button>
        <button type="button" className="button" onClick={onClose}>
          {t.closeDialog}
        </button>
      </div>
    </Dialog>
  );
}
