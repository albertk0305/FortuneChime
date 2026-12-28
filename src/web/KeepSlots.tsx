import type { Draw, KeepsResponse } from "../shared/api.ts";
import { useMessages } from "./i18n/index.ts";

interface Props {
  keeps: KeepsResponse;
  onSelect: (draw: Draw) => void;
}

export function KeepSlots({ keeps, onSelect }: Props) {
  const t = useMessages();
  const bySlot = new Map(keeps.items.map((item) => [item.slot, item.draw]));
  const slots = Array.from({ length: keeps.max }, (_, index) => index + 1);

  return (
    <ol className="slots">
      {slots.map((slot) => {
        const draw = bySlot.get(slot);
        if (!draw) {
          return (
            <li key={slot} className="slot empty" aria-label={t.keeps.emptySlot(slot)}>
              <span className="slot-index" aria-hidden="true">
                {String(slot).padStart(2, "0")}
              </span>
            </li>
          );
        }
        return (
          <li key={slot}>
            <button
              type="button"
              className={draw.newYear ? "slot new-year" : "slot"}
              onClick={() => onSelect(draw)}
            >
              <span className="slot-category">{t.categories[draw.category]}</span>
              <strong className={`grade-text ${draw.grade}`}>{t.grades[draw.grade]}</strong>
              <time dateTime={draw.drawDate}>{draw.drawDate.replaceAll("-", ".")}</time>
              {draw.newYear && <span className="visually-hidden">{t.newYear}</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
