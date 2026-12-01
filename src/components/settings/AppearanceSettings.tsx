import { useTranslation } from "react-i18next";
import { Moon, Sun } from "lucide-react";
import LanguageSelect from "../ui/LanguageSelect";
import InstallApp from "../pwa/InstallApp";
import { useThemeStore, type Theme } from "../../stores/themeStore";

/** Tema, idioma e instalación de la app. */
export default function AppearanceSettings() {
  const { t } = useTranslation();
  const { theme, setTheme } = useThemeStore();
  const options: { value: Theme; label: string; icon: typeof Sun }[] = [
    { value: "light", label: t("settings.theme_light"), icon: Sun },
    { value: "dark", label: t("settings.theme_dark"), icon: Moon },
  ];
  return (
    <>
      <InstallApp />
      <section className="card p-5">
        <h2 className="mb-3 text-base font-semibold">{t("settings.appearance")}</h2>
        <div className="flex gap-2" role="radiogroup" aria-label={t("settings.appearance")}>
          {options.map(({ value, label, icon: Icon }) => (
            <button key={value} role="radio" aria-checked={theme === value} onClick={() => setTheme(value)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                theme === value ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" : "border-line text-muted hover:bg-surface-2"
              }`}>
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>
      </section>
      <section className="card p-5">
        <h2 className="mb-3 text-base font-semibold">{t("settings.language")}</h2>
        <LanguageSelect />
      </section>
    </>
  );
}
