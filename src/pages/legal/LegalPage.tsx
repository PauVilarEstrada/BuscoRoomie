import { Navigate, useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import Logo from "../../components/ui/Logo";
import LanguageSelect from "../../components/ui/LanguageSelect";
import Button from "../../components/ui/Button";
import { LEGAL, type DocKey } from "./content";

export default function LegalPage() {
  const { doc } = useParams<{ doc: string }>();
  const { i18n, t } = useTranslation();

  if (!doc || !(doc in LEGAL)) return <Navigate to="/" replace />;
  const lang = i18n.language.startsWith("en") ? "en" : "es";
  const content = LEGAL[doc as DocKey][lang];

  function resetConsent() {
    localStorage.removeItem("br-consent");
    window.location.reload();
  }

  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-4 py-6">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <LanguageSelect compact />
      </div>

      <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <ArrowLeft size={16} />
        {t("legal.back")}
      </Link>

      <h1 className="text-3xl font-extrabold tracking-tight">{content.title}</h1>
      <p className="mt-1 text-sm text-zinc-400">
        {t("legal.updated")}: {content.updated}
      </p>
      <p className="mt-4 text-zinc-600 dark:text-zinc-400">{content.intro}</p>

      <div className="mt-8 flex flex-col gap-6">
        {content.sections.map((s) => (
          <section key={s.h}>
            <h2 className="mb-2 font-bold">{s.h}</h2>
            {s.p.map((para, i) => (
              <p key={i} className="mb-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {para}
              </p>
            ))}
          </section>
        ))}
      </div>

      {doc === "cookies" && (
        <Button variant="secondary" className="mt-8" onClick={resetConsent}>
          {t("legal.change_consent")}
        </Button>
      )}

      <div className="mt-10 flex gap-4 border-t border-zinc-200 pt-6 text-sm dark:border-zinc-800">
        <Link to="/legal/privacy" className="text-brand-500 hover:underline">{t("legal.privacy")}</Link>
        <Link to="/legal/cookies" className="text-brand-500 hover:underline">{t("legal.cookies")}</Link>
        <Link to="/legal/terms" className="text-brand-500 hover:underline">{t("legal.terms")}</Link>
      </div>
    </div>
  );
}
