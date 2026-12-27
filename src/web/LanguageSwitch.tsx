import type { Language } from "../shared/fortune.ts";
import { useLanguage } from "./i18n/index.ts";

const names: Record<Language, string> = { ko: "한국어", en: "English" };

interface Props {
  languages: readonly Language[];
  onChange: (language: Language) => void;
}

export function LanguageSwitch({ languages, onChange }: Props) {
  const current = useLanguage();
  return (
    <div className="language-switch">
      {languages.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={language === current}
          onClick={() => onChange(language)}
        >
          {names[language]}
        </button>
      ))}
    </div>
  );
}
