import { tx } from "../../lib/tx";
import { api } from "../../lib/api";
import { useTranslation } from "react-i18next";
import { LANGUAGES } from "../../lib/i18n";

/**
 * Selector de idioma. Al cambiar se recarga la página para que todos los
 * textos (también los calculados al cargar cada pantalla) salgan en el nuevo idioma.
 */
export default function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { i18n } = useTranslation();
  const current = LANGUAGES.find((l) => i18n.language?.startsWith(l.code)) ?? LANGUAGES[0];

  async function change(code: string) {
    if (code === current.code) return;
    await i18n.changeLanguage(code);
    // Si hay sesión, guarda el idioma para que los correos y avisos lleguen en él.
    await api.put("/profile/lang", { lang: code }).catch(() => undefined);
    window.location.reload();
  }

  if (compact) {
    return (
      <select
        aria-label={tx("Idioma · Language")}
        value={current.code}
        onChange={(e) => void change(e.target.value)}
        className="rounded-full bg-transparent px-2 py-1.5 text-sm font-medium text-muted outline-none hover:bg-surface-2"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>{l.name}</option>
        ))}
      </select>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={tx("Idioma · Language")}>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          role="radio"
          aria-checked={current.code === l.code}
          lang={l.code}
          onClick={() => void change(l.code)}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
            current.code === l.code
              ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
              : "border-line text-muted hover:bg-surface-2"
          }`}
        >
          {l.name}
        </button>
      ))}
    </div>
  );
}
