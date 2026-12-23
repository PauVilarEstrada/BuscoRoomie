import { Link, Navigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import Logo from "../../components/ui/Logo";
import LanguageSelect from "../../components/ui/LanguageSelect";
import Button from "../../components/ui/Button";
import LegalLinks from "../../components/legal/LegalLinks";
import { LEGAL_ALIASES, LEGAL_SLUGS, SITE, type LegalSlug } from "../../lib/site";
import { useSeo } from "../../lib/useSeo";
import { tx } from "../../lib/tx";
import { ca } from "./docs/ca";
import { en } from "./docs/en";
import { es } from "./docs/es";
import { fr } from "./docs/fr";
import { it } from "./docs/it";
import { LEGAL_UPDATED, type LegalSet } from "./docs/types";

// Los 5 idiomas van dentro de la página (unos 15 KB comprimidos): un viaje de red menos al abrirla.
const DOCS: Record<string, LegalSet> = { es, ca, en, fr, it };

const PENDING = () => tx("(pendiente de completar por el titular)");

/** Sustituye los marcadores {holder}, {email}… por los datos del sitio. */
function fill(text: string): string {
  const values: Record<string, string> = {
    holder: SITE.holder || PENDING(),
    holderId: SITE.holderId || PENDING(),
    address: SITE.address || PENDING(),
    email: SITE.email,
    domain: SITE.url || window.location.origin,
  };
  return text.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m); // eslint-disable-line ts-patterns/require-regex-example -- marcadores {nombre}
}

/** Aviso legal, privacidad, cookies y términos, en el idioma del usuario. */
export default function LegalPage() {
  const { doc = "" } = useParams<{ doc: string }>();
  const { i18n, t } = useTranslation();
  const lang = (i18n.resolvedLanguage ?? i18n.language ?? "es").split("-")[0] ?? "es";
  const slug = (LEGAL_SLUGS as readonly string[]).includes(doc) ? (doc as LegalSlug) : LEGAL_ALIASES[doc.toLowerCase()];
  const content = slug ? (DOCS[lang] ?? es)[slug] : null;

  useSeo({
    title: content?.title ?? SITE.name,
    description: content ? fill(content.intro).slice(0, 160) : "",
    path: slug ? `/legal/${slug}` : undefined,
  });

  if (!slug) return <Navigate to="/" replace />;
  if (doc !== slug) return <Navigate to={`/legal/${slug}`} replace />;

  function resetConsent() {
    try {
      localStorage.removeItem("br-consent");
    } catch {
      /* sin almacenamiento */
    }
    window.location.reload();
  }

  const date = new Date(LEGAL_UPDATED).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-4 py-6">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <LanguageSelect compact />
      </div>

      <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={16} />
        {t("legal.back")}
      </Link>

      {content && (
        <article>
          <h1 className="text-3xl font-extrabold tracking-tight">{content.title}</h1>
          <p className="mt-1 text-sm text-subtle">{t("legal.updated")}: {date}</p>
          <p className="mt-4 text-muted">{fill(content.intro)}</p>

          <div className="mt-8 flex flex-col gap-6">
            {content.sections.map((s) => (
              <section key={s.h}>
                <h2 className="mb-2 font-bold">{fill(s.h)}</h2>
                {s.p.map((para) => (
                  <p key={para} className="mb-2 text-sm leading-relaxed text-muted">{fill(para)}</p>
                ))}
              </section>
            ))}
          </div>

          {slug === "cookies" && (
            <Button variant="secondary" className="mt-8" onClick={resetConsent}>{t("legal.change_consent")}</Button>
          )}
        </article>
      )}

      <LegalLinks className="mt-10 border-t border-line pt-6" />
    </div>
  );
}
