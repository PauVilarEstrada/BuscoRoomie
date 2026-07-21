import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X, Wand2, Lock, Check, RefreshCw, Lightbulb } from "lucide-react";
import Button from "../ui/Button";
import {
  generateBio, creditsLeft, PlanRequiredError, DailyLimitError,
  type AssistantResult,
} from "../../services/aiService";
import { hasAiAssistant } from "../../lib/badges";
import type { Profile } from "../../types/db";

interface Props {
  profile: Profile;
  completeness?: number;
  /** Se llama con la bio elegida (ya editada por el usuario). */
  onUse: (bio: string) => void;
  className?: string;
}

/**
 * Asistente de perfil con IA. Incluido solo en los planes de pago:
 * a los usuarios gratuitos se les muestra qué es y un enlace a los planes.
 */
export default function BioAssistant({ profile, completeness, onUse, className }: Props) {
  const { t, i18n } = useTranslation();
  const paid = hasAiAssistant(profile);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={[
          "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors",
          paid
            ? "bg-gradient-to-r from-brand-500 to-brand-600 text-white hover:opacity-90"
            : "border border-zinc-200 text-zinc-500 hover:border-brand-400 hover:text-brand-600 dark:border-zinc-700 dark:text-zinc-400",
          className ?? "",
        ].join(" ")}
      >
        {paid ? <Wand2 size={15} /> : <Lock size={15} />}
        {t("assistant.cta")}
      </button>

      <AnimatePresence>
        {open && (
          <Modal
            profile={profile}
            completeness={completeness}
            paid={paid}
            lang={i18n.language}
            onClose={() => setOpen(false)}
            onUse={(bio) => { onUse(bio); setOpen(false); }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ */

function Modal({
  profile, completeness, paid, lang, onClose, onUse,
}: {
  profile: Profile;
  completeness?: number;
  paid: boolean;
  lang: string;
  onClose: () => void;
  onUse: (bio: string) => void;
}) {
  const { t } = useTranslation();
  const [ideas, setIdeas] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AssistantResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (paid) void creditsLeft().then(setLeft);
  }, [paid]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function run() {
    if (ideas.trim().length < 4) return;
    setLoading(true);
    setError(null);
    setPicked(null);
    try {
      const res = await generateBio({ ideas, lang, profile, completeness });
      setResult(res);
      if (paid) void creditsLeft().then(setLeft);
    } catch (e) {
      if (e instanceof PlanRequiredError) setError(t("assistant.locked_body"));
      else if (e instanceof DailyLimitError) setError(t("assistant.limit"));
      else setError(t("assistant.error"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 grid place-items-end bg-black/50 backdrop-blur-sm sm:place-items-center"
    >
      <motion.div
        initial={{ y: 40, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 40, opacity: 0, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 sm:max-w-lg sm:rounded-3xl dark:bg-zinc-900"
      >
        {/* Cabecera */}
        <div className="mb-5 flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 text-white">
            <Sparkles size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold">{t("assistant.title")}</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("assistant.subtitle")}</p>
          </div>
          <button onClick={onClose} aria-label="×"
            className="grid h-8 w-8 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X size={18} />
          </button>
        </div>

        {/* Bloqueado para el plan gratuito */}
        {!paid ? (
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-6 text-center dark:border-zinc-800 dark:bg-zinc-800/50">
            <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
              <Lock size={22} />
            </span>
            <h3 className="font-bold">{t("assistant.locked_title")}</h3>
            <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
              {t("assistant.locked_body")}
            </p>
            <Link to="/pricing" onClick={onClose} className="mt-5 inline-block">
              <Button className="px-6">{t("assistant.locked_cta")}</Button>
            </Link>
          </div>
        ) : (
          <>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("assistant.intro")}</p>

            <textarea
              value={ideas}
              onChange={(e) => setIdeas(e.target.value)}
              rows={3}
              maxLength={600}
              placeholder={t("assistant.input_placeholder")}
              className="mt-3 w-full resize-none rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 text-sm outline-none focus:border-brand-400 dark:border-zinc-700 dark:bg-zinc-800"
            />

            <div className="mt-3 flex items-center gap-3">
              <Button onClick={run} disabled={loading || ideas.trim().length < 4} className="flex-1">
                {loading ? (
                  <span className="inline-flex items-center gap-2">
                    <RefreshCw size={15} className="animate-spin" /> …
                  </span>
                ) : result ? (
                  <span className="inline-flex items-center gap-2"><RefreshCw size={15} /> {t("assistant.regenerate")}</span>
                ) : (
                  <span className="inline-flex items-center gap-2"><Wand2 size={15} /> {t("assistant.generate")}</span>
                )}
              </Button>
              {left != null && (
                <span className="shrink-0 text-xs text-zinc-400">{left} / {15}</span>
              )}
            </div>

            {error && (
              <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
                {error}
              </p>
            )}

            {result && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-5">
                {/* Nota del perfil */}
                <div className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold">{t("assistant.score")}</p>
                    <p className="text-2xl font-extrabold text-brand-500">{result.score}<span className="text-sm text-zinc-400">/100</span></p>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${result.score}%` }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                      className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-400"
                    />
                  </div>
                </div>

                {/* Propuestas */}
                <div>
                  <p className="mb-2 text-sm font-bold">{t("assistant.proposals")}</p>
                  <div className="space-y-2">
                    {result.bios.map((bio, i) => (
                      <button
                        key={i}
                        onClick={() => { setPicked(i); setDraft(bio); }}
                        className={[
                          "w-full rounded-2xl border p-3.5 text-left text-sm transition-colors",
                          picked === i
                            ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10"
                            : "border-zinc-200 hover:border-brand-300 dark:border-zinc-800 dark:hover:border-brand-500/50",
                        ].join(" ")}
                      >
                        {bio}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Editor + guardar */}
                {picked != null && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <p className="mb-2 text-xs text-zinc-400">{t("assistant.editable")}</p>
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      rows={4}
                      maxLength={500}
                      className="w-full resize-none rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 text-sm outline-none focus:border-brand-400 dark:border-zinc-700 dark:bg-zinc-800"
                    />
                    <Button onClick={() => onUse(draft.trim())} className="mt-3 w-full">
                      <span className="inline-flex items-center gap-2"><Check size={15} /> {t("assistant.use")}</span>
                    </Button>
                  </motion.div>
                )}

                {/* Consejos */}
                {result.tips.length > 0 && (
                  <div className="rounded-2xl bg-amber-50 p-4 dark:bg-amber-500/10">
                    <p className="mb-2 inline-flex items-center gap-1.5 text-sm font-bold text-amber-700 dark:text-amber-400">
                      <Lightbulb size={15} /> {t("assistant.tips")}
                    </p>
                    <ul className="space-y-1.5">
                      {result.tips.map((tip, i) => (
                        <li key={i} className="flex gap-2 text-sm text-amber-900 dark:text-amber-200/90">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-500" />
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </motion.div>
            )}
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
