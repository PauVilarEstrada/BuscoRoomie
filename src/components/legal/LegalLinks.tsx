import { Link } from "react-router";
import { useTranslation } from "react-i18next";

/** Enlaces legales y de contacto (pie de la portada, páginas legales y de acceso). */
export default function LegalLinks({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  const cls = "text-muted hover:text-fg hover:underline";
  return (
    <nav aria-label={t("legal.nav")} className={`flex flex-wrap gap-x-5 gap-y-2 text-sm ${className}`}>
      <Link to="/legal/notice" className={cls}>{t("legal.notice")}</Link>
      <Link to="/legal/privacy" className={cls}>{t("legal.privacy")}</Link>
      <Link to="/legal/cookies" className={cls}>{t("legal.cookies")}</Link>
      <Link to="/legal/terms" className={cls}>{t("legal.terms")}</Link>
      <Link to="/contacto" className={`${cls} font-semibold`}>{t("legal.contact")}</Link>
    </nav>
  );
}
