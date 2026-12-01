import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { Cookie } from "lucide-react";
import Button from "../ui/Button";
import { AD_CLIENT, notifyConsentChange } from "../../lib/ads";

export type Consent = "all" | "essential";

export function getConsent(): Consent | null {
  const v = localStorage.getItem("br-consent");
  return v === "all" || v === "essential" ? v : null;
}

export default function CookieBanner() {
  const { t } = useTranslation();
  // Sin anuncios configurados solo usamos cookies técnicas (sesión), que no
  // requieren consentimiento: el banner aparece cuando haya publicidad.
  const [visible, setVisible] = useState(() => Boolean(AD_CLIENT) && getConsent() === null);

  function choose(consent: Consent) {
    localStorage.setItem("br-consent", consent);
    setVisible(false);
    // Avisa a los AdSlot montados: "all" → anuncios personalizados,
    // "essential" → anuncios NO personalizados (npa=1). Ver src/lib/ads.ts
    notifyConsentChange();
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: "spring", damping: 24, stiffness: 260 }}
          className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-4"
        >
          <div className="mx-auto flex max-w-2xl flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                <Cookie size={20} />
              </span>
              <div>
                <h2 className="font-bold">{t("cookies.title")}</h2>
                <p className="mt-1 text-sm text-muted">
                  {t("cookies.text")}{" "}
                  <a href="/legal/cookies.html" className="font-medium text-brand-500 hover:underline">
                    {t("cookies.more")}
                  </a>
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => choose("essential")}>
                {t("cookies.essential")}
              </Button>
              <Button onClick={() => choose("all")}>{t("cookies.accept_all")}</Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
