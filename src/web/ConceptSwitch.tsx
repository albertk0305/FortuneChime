import { type Concept, CONCEPTS } from "../shared/fortune.ts";
import { useConcept } from "./concept.ts";
import { useMessages } from "./i18n/index.ts";

interface Props {
  onChange: (concept: Concept) => void;
}

/** 고르면 다음에 뽑는 운세부터 적용하고 이 브라우저에 기억한다. */
export function ConceptSwitch({ onChange }: Props) {
  const t = useMessages();
  const current = useConcept();
  return (
    <div className="concept-switch" role="group" aria-label={t.main.concept}>
      <span aria-hidden="true">{t.main.conceptShort}</span>
      {CONCEPTS.map((concept) => (
        <button
          key={concept}
          type="button"
          aria-pressed={concept === current}
          onClick={() => onChange(concept)}
        >
          {t.concepts[concept]}
        </button>
      ))}
    </div>
  );
}
