import { type Concept, CONCEPTS } from "../shared/fortune.ts";
import { useConcept } from "./concept.ts";
import { Dialog } from "./Dialog.tsx";
import { useMessages } from "./i18n/index.ts";

interface Props {
  onConceptChange: (concept: Concept) => void;
  onClose: () => void;
}

/** 고르면 다음에 뽑는 운세부터 적용하고 이 브라우저에 기억한다. */
export function OptionsDialog({ onConceptChange, onClose }: Props) {
  const t = useMessages();
  const current = useConcept();
  return (
    <Dialog label={t.options.title} onClose={onClose}>
      <h2 className="options-title">{t.options.title}</h2>
      <fieldset className="concepts">
        <legend>{t.options.concept}</legend>
        {CONCEPTS.map((concept) => (
          <label key={concept} className="concept">
            <input
              type="radio"
              name="concept"
              checked={concept === current}
              onChange={() => onConceptChange(concept)}
            />
            <span>
              <strong>{t.concepts[concept].name}</strong>
              <small>{t.concepts[concept].description}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="hint-text">{t.options.notice}</p>
      <button type="button" className="button" onClick={onClose}>
        {t.closeDialog}
      </button>
    </Dialog>
  );
}
