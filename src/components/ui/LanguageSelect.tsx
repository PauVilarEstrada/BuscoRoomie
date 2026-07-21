import { useTranslation } from "react-i18next";
import { LANGUAGES } from "../../lib/i18n";

/** Selector de idioma (8 idiomas, inglés por defecto). */
export default function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { i18n } = useTranslation();
  const current = LANGUAGES.find((l) => i18n.language.startsWith(l.code)) ?? LANGUAGES[0];

  if (compact) {
    return (
      <select
        aria-label="Language"
        value={current.code}
        onChange={(e) => i18n.changeLanguage(e.target.value)}
        className="rounded-full bg-transparent px-2 py-1.5 text-sm font-medium text-zinc-500 outline-none hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>{l.flag} {l.code.toUpperCase()}</option>
        ))}
      </select>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          onClick={() => i18n.changeLanguage(l.code)}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
            current.code === l.code
              ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
              : "border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800/60"
          }`}
        >
          <span className="text-base">{l.flag}</span> {l.name}
        </button>
      ))}
    </div>
  );
}
