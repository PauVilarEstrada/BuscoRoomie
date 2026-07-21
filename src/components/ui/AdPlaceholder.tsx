import { useTranslation } from "react-i18next";

/**
 * Placeholder para AdSense. Cuando tengas la cuenta aprobada,
 * sustituye el contenido por el <ins class="adsbygoogle"> correspondiente.
 */
export default function AdPlaceholder({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <div
      className={`flex items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-100/50 text-xs uppercase tracking-widest text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-600 ${className}`}
      aria-label={t("common.ad")}
    >
      {t("common.ad")}
    </div>
  );
}
