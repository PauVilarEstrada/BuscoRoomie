import { useState } from "react";
import { Link } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import {
  Flame, MapPin, MessageCircle, Sun, Moon, Heart,
  Bell, Sparkles, ChevronDown, UserPlus, Handshake, Euro,
  Users, Star, BadgeCheck, Bookmark, Check, X,
  ShieldCheck, Languages, Calculator, FileText, Video, CalendarDays,
  Image as ImageIcon, Zap, Plane, GitCompare, BarChart3, Mail, Smartphone, Flag, Clock,
  Bot,
} from "lucide-react";
import Logo from "../components/ui/Logo";
import { METROS } from "../lib/cities";
import InstallApp from "../components/pwa/InstallApp";
import Button from "../components/ui/Button";
import AdSlot from "../components/ui/AdSlot";
import LanguageSelect from "../components/ui/LanguageSelect";
import Modalidades from "../components/landing/Modalidades";
import SupportChat from "../components/support/SupportChat";
import Counter from "../components/landing/Counter";
import { useThemeStore } from "../stores/themeStore";

/* ---------- animación de entrada reutilizable ---------- */
const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.5 },
};

/* Iconos de los 4 pasos y de cada grupo/feature, en el mismo orden que los
   textos de la traducción. Así el contenido vive en i18n y aquí solo el icono. */
const STEP_ICONS = [UserPlus, Flame, Handshake, MessageCircle];
const FEATURE_ICONS = [
  [Sparkles, Flame, Star, X, Sparkles, Plane],
  [MapPin, FileText, Video, CalendarDays, Calculator, BarChart3, GitCompare, Bookmark],
  [MessageCircle, Languages, Sparkles, Users, CalendarDays, FileText, Heart, Star],
  [Bell, Smartphone, Languages, Moon, BadgeCheck, Bot, Zap],
];
const TRUST_ICONS = [BadgeCheck, ShieldCheck, ImageIcon, Flag, Euro, Clock];

/* ---------- mockup de móvil con swipe animado ---------- */
function PhoneMockup() {
  const { t } = useTranslation();
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, rotate: 4 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 0.7, delay: 0.3 }}
      className="relative mx-auto w-64 sm:w-72"
    >
      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        className="rounded-[2.6rem] border-[10px] border-zinc-900 bg-surface shadow-[0_40px_80px_-30px_rgb(33_28_72/0.45)] dark:border-zinc-700"
      >
        <div className="rounded-[1.6rem] p-3">
          {/* Tarjeta que hace swipe en bucle */}
          <motion.div
            animate={{ x: [0, 0, 90, 0], rotate: [0, 0, 8, 0], opacity: [1, 1, 0, 1] }}
            transition={{ duration: 4.5, times: [0, 0.55, 0.75, 0.76], repeat: Infinity, repeatDelay: 1 }}
            className="relative overflow-hidden rounded-2xl"
          >
            <div className="flex h-80 items-end bg-gradient-to-br from-brand-300 via-brand-500 to-accent-400 p-4 sm:h-96">
              <div>
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
                  {t("home.phone.badge")}
                </span>
                <p className="mt-1 font-bold text-white">Laura, 24</p>
                <p className="text-xs text-white/80">Gràcia · {t("home.phone.price")}</p>
              </div>
            </div>
            <motion.span
              animate={{ opacity: [0, 0, 1, 0] }}
              transition={{ duration: 4.5, times: [0, 0.5, 0.65, 0.76], repeat: Infinity, repeatDelay: 1 }}
              className="absolute top-4 left-3 -rotate-12 rounded-md border-4 border-emerald-300 px-2 py-0.5 text-lg font-extrabold text-emerald-300"
            >
              LIKE
            </motion.span>
          </motion.div>
          {/* Botones */}
          <div className="mt-3 flex items-center justify-center gap-5 pb-1">
            <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-red-400 text-red-400">✕</span>
            <motion.span
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ duration: 1.4, repeat: Infinity }}
              className="grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-accent-400 to-accent-600 text-white shadow-lg shadow-accent-500/30"
            >
              <Heart size={18} fill="currentColor" />
            </motion.span>
          </div>
        </div>
      </motion.div>
      {/* Burbuja de match flotante */}
      <motion.div
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.2, type: "spring", damping: 12 }}
        className="absolute -right-6 top-10 rounded-2xl border border-line bg-surface px-3 py-2 text-xs font-bold shadow-[var(--shadow-pop)]"
      >
        🎉 {t("home.phone.match")}
      </motion.div>
      <motion.div
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.6, type: "spring", damping: 12 }}
        className="absolute -left-8 bottom-16 rounded-2xl border border-line bg-surface px-3 py-2 text-xs shadow-[var(--shadow-pop)]"
      >
        💬 {t("home.phone.msg")}
      </motion.div>
    </motion.div>
  );
}

/* ---------- FAQ ---------- */
function Faq() {
  const { t } = useTranslation();
  const faqs = t("home.faq.items", { returnObjects: true }) as { q: string; a: string }[];
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="mx-auto max-w-2xl divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
      {faqs.map((f, i) => (
        <div key={f.q}>
          <button
            onClick={() => setOpen(open === i ? null : i)}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold"
          >
            {f.q}
            <motion.span animate={{ rotate: open === i ? 180 : 0 }} className="shrink-0 text-zinc-400">
              <ChevronDown size={18} />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <p className="px-5 pb-4 text-sm leading-relaxed text-muted">{f.a}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

/* ================= LANDING ================= */
export default function Landing() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useThemeStore();

  const steps = t("home.steps.items", { returnObjects: true }) as { title: string; desc: string }[];
  const featureGroups = t("home.features.groups", { returnObjects: true }) as {
    group: string; blurb: string; items: { title: string; desc: string }[];
  }[];
  const trust = t("home.security.items", { returnObjects: true }) as { title: string; desc: string }[];
  const metricLabels = t("home.metrics", { returnObjects: true }) as {
    modalidades: string; criteria: string; languages: string; commission: string;
  };

  return (
    <div className="min-h-dvh overflow-x-hidden">
      {/* Chatbot de soporte */}
      <SupportChat />

      {/* Anuncios laterales (solo pantallas muy anchas) */}
      <div className="fixed top-28 left-4 hidden 2xl:block">
        <AdSlot slot="sidebar" format="vertical" className="h-[600px] w-40" />
      </div>
      <div className="fixed top-28 right-4 hidden 2xl:block">
        <AdSlot slot="sidebar" format="vertical" className="h-[600px] w-40" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4">
          <Logo />
          <nav className="hidden items-center gap-7 whitespace-nowrap text-sm font-medium text-muted xl:flex">
            <a href="#modalidades" className="hover:text-fg">{t("home.nav.modalidades")}</a>
            <a href="#funciones" className="hover:text-fg">{t("home.nav.funciones")}</a>
            <a href="#seguridad" className="hover:text-fg">{t("home.nav.seguridad")}</a>
            <a href="#gratis" className="hover:text-fg">{t("home.free.title")}</a>
            <a href="#faq" className="hover:text-fg">{t("home.nav.faq")}</a>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSelect compact />
            <button onClick={toggleTheme} aria-label={t("home.theme_toggle")}
              className="grid h-9 w-9 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800">
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link to="/auth/login" className="hidden sm:block">
              <Button variant="ghost" className="whitespace-nowrap">{t("landing.cta_login")}</Button>
            </Link>
            <Link to="/auth/register">
              <Button className="whitespace-nowrap">{t("landing.cta_register")}</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4">
        {/* ===== HERO ===== */}
        <section className="grid items-center gap-12 py-14 md:grid-cols-[1.15fr_0.85fr] md:py-24">
          <div>
            <motion.span
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
            >
              <Euro size={13} /> {t("home.hero.badge")}
            </motion.span>
            <motion.h1
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
              className="mt-5 text-[40px] font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-[60px]"
            >
              {t("home.hero.title")}{" "}
              <span className="bg-gradient-to-r from-brand-600 via-brand-500 to-accent-500 bg-clip-text text-transparent">
                {t("home.hero.title_accent")}
              </span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}
              className="mt-5 max-w-lg text-lg text-muted"
            >
              {t("home.hero.subtitle")}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
              className="mt-8 flex flex-col gap-3 sm:flex-row"
            >
              <Link to="/auth/register">
                <Button size="lg" className="w-full px-8 sm:w-auto">{t("home.hero.cta_register")}</Button>
              </Link>
              <span className="hidden sm:block"><InstallApp variant="button" /></span>
              <Link to="/auth/login" className="sm:hidden">
                <Button variant="outline" size="lg" className="w-full px-8 sm:w-auto">
                  {t("home.hero.cta_login")}
                </Button>
              </Link>
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
              className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted"
            >
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-emerald-500" /> {t("home.hero.no_card")}</span>
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-emerald-500" /> {t("home.hero.no_fees")}</span>
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-emerald-500" /> {t("home.hero.cancel")}</span>
            </motion.div>
          </div>
          <PhoneMockup />
        </section>

        {/* ===== MODALIDADES ===== */}
        <section id="modalidades" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t("home.modes.title")}</h2>
            <p className="mx-auto mt-3 max-w-xl text-muted">
              {t("home.modes.subtitle")}
            </p>
          </motion.div>
          <motion.div {...fadeUp}>
            <Modalidades />
          </motion.div>
        </section>

        {/* ===== BANDA DE MÉTRICAS ===== */}
        <section className="py-6">
          <motion.div {...fadeUp}
            className="grid grid-cols-2 gap-4 rounded-3xl border border-zinc-200 bg-white p-6 text-center sm:grid-cols-4 dark:border-zinc-800 dark:bg-zinc-900">
            {[
              { to: 3, suffix: "", label: metricLabels.modalidades },
              { to: 15, suffix: "+", label: metricLabels.criteria },
              { to: 10, suffix: "", label: metricLabels.languages },
              { to: 0, prefix: "", suffix: " €", label: metricLabels.commission },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-3xl font-extrabold text-brand-500">
                  <Counter to={s.to} suffix={s.suffix} prefix={s.prefix ?? ""} />
                </p>
                <p className="mt-1 text-xs text-muted">{s.label}</p>
              </div>
            ))}
          </motion.div>
        </section>

        {/* ===== CÓMO FUNCIONA ===== */}
        <section id="como-funciona" className="scroll-mt-24 py-14">
          <motion.h2 {...fadeUp} className="mb-10 text-center text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t("home.steps.heading")}
          </motion.h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, i) => {
              const Icon = STEP_ICONS[i] ?? Flame;
              return (
                <motion.div key={step.title} {...fadeUp} transition={{ duration: 0.5, delay: i * 0.1 }} className="relative rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                  <span className="absolute top-4 right-5 text-4xl font-extrabold text-zinc-100 dark:text-zinc-800">
                    {i + 1}
                  </span>
                  <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                    <Icon size={22} />
                  </span>
                  <h3 className="font-bold">{step.title}</h3>
                  <p className="mt-1 text-sm text-muted">{step.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* ===== FEATURES ===== */}
        <section id="funciones" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-12 text-center">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t("home.features.heading")}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted">
              {t("home.features.subtitle")}
            </p>
          </motion.div>

          <div className="flex flex-col gap-14">
            {featureGroups.map((g, gi) => (
              <div key={g.group}>
                <motion.div {...fadeUp} className="mb-6">
                  <h3 className="text-xl font-extrabold tracking-tight sm:text-2xl">{g.group}</h3>
                  <p className="mt-1.5 max-w-2xl text-sm text-muted">{g.blurb}</p>
                </motion.div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {g.items.map((item, i) => {
                    const Icon = FEATURE_ICONS[gi]?.[i] ?? Sparkles;
                    return (
                      <motion.div key={item.title} {...fadeUp} transition={{ duration: 0.45, delay: (i % 3) * 0.06 }}
                        className="rounded-3xl border border-zinc-200 bg-white p-6 transition-shadow hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                        <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                          <Icon size={22} />
                        </span>
                        <h4 className="font-bold">{item.title}</h4>
                        <p className="mt-1 text-sm text-muted">{item.desc}</p>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ===== SEGURIDAD Y CONFIANZA ===== */}
        <section id="seguridad" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <ShieldCheck size={13} /> {t("home.security.badge")}
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t("home.security.title")}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted">
              {t("home.security.subtitle")}
            </p>
          </motion.div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {trust.map((item, i) => {
              const Icon = TRUST_ICONS[i] ?? ShieldCheck;
              return (
                <motion.div key={item.title} {...fadeUp} transition={{ duration: 0.45, delay: (i % 3) * 0.06 }}
                  className="rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                  <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                    <Icon size={22} />
                  </span>
                  <h3 className="font-bold">{item.title}</h3>
                  <p className="mt-1 text-sm text-muted">{item.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* ===== CIUDADES ===== */}
        <section id="ciudades" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-8 text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("home.cities.title", "Empezamos en tres ciudades")}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted">{t("home.cities.subtitle", "Barcelona, Madrid y Valencia con sus áreas metropolitanas. Más gente en tu ciudad significa mejores matches.")}</p>
          </motion.div>
          <div className="grid gap-4 sm:grid-cols-3">
            {METROS.map((m) => (
              <a key={m.id} href={`/habitaciones/${m.id}`} className="card group p-6 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop)]">
                <MapPin className="text-brand-600" />
                <p className="mt-4 text-xl font-bold">{m.name}</p>
                <p className="mt-1 text-sm text-muted">{m.neighborhoods.slice(0, 4).join(", ")}…</p>
                <p className="mt-4 text-sm font-semibold text-brand-600 group-hover:underline dark:text-brand-300">{t("home.cities.cta", "Ver habitaciones")} →</p>
              </a>
            ))}
          </div>
        </section>

        {/* ===== POR QUÉ GRATIS ===== */}
        <section id="gratis" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp}
            className="mx-auto max-w-3xl rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 p-8 text-white sm:p-12">
            <h2 className="text-3xl font-extrabold tracking-tight">{t("home.free.title")}</h2>
            <p className="mt-4 text-white/90"><Trans i18nKey="home.free.p1" components={{ strong: <strong /> }} /></p>
            <p className="mt-3 text-white/90"><Trans i18nKey="home.free.p2" components={{ strong: <strong /> }} /></p>
            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm font-semibold">
              <span className="rounded-full bg-white/15 px-4 py-2 backdrop-blur">✓ {t("home.free.chip1")}</span>
              <span className="rounded-full bg-white/15 px-4 py-2 backdrop-blur">✓ {t("home.free.chip2")}</span>
              <span className="rounded-full bg-white/15 px-4 py-2 backdrop-blur">✓ {t("home.free.chip3")}</span>
            </div>
          </motion.div>
        </section>

        {/* ===== FAQ ===== */}
        <section id="faq" className="scroll-mt-24 py-14">
          <motion.h2 {...fadeUp} className="mb-8 text-center text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t("home.faq.heading")}
          </motion.h2>
          <motion.div {...fadeUp}>
            <Faq />
          </motion.div>
        </section>

        {/* ===== CONTACTO ===== */}
        <section id="contacto" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
              <Mail size={13} /> {t("home.contact.badge")}
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{t("home.contact.title")}</h2>
            <p className="mx-auto mt-3 max-w-xl text-muted">
              {t("home.contact.subtitle")}
            </p>
          </motion.div>

          <div className="grid gap-4 md:grid-cols-3">
            <motion.a
              {...fadeUp}
              href="mailto:searchroomie@gmail.com"
              className="group flex flex-col justify-between rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 p-8 text-white md:col-span-2"
            >
              <div>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15 backdrop-blur">
                  <Mail size={24} />
                </span>
                <h3 className="mt-5 text-xl font-bold">{t("home.contact.email_title")}</h3>
                <p className="mt-1.5 text-white/90">
                  {t("home.contact.email_desc")}
                </p>
              </div>
              <p className="mt-6 text-2xl font-extrabold break-all group-hover:underline sm:text-3xl">
                searchroomie@gmail.com
              </p>
            </motion.a>

            <motion.div {...fadeUp} transition={{ duration: 0.5, delay: 0.08 }} className="flex flex-col gap-4">
              <div className="flex-1 rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                  <Clock size={22} />
                </span>
                <h3 className="font-bold">{t("home.contact.hours_title")}</h3>
                <p className="mt-1 text-sm text-muted">
                  {t("home.contact.hours_desc")}
                </p>
              </div>
              <div className="flex-1 rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                  <ShieldCheck size={22} />
                </span>
                <h3 className="font-bold">{t("home.contact.report_title")}</h3>
                <p className="mt-1 text-sm text-muted">
                  {t("home.contact.report_desc")}
                </p>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ===== CTA FINAL ===== */}
        <section className="py-16 text-center">
          <motion.div {...fadeUp}>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {t("home.cta.title")}{" "}
              <span className="bg-gradient-to-r from-brand-600 via-brand-500 to-accent-500 bg-clip-text text-transparent">{t("home.cta.title_accent")}</span>
            </h2>
            <p className="mx-auto mt-3 max-w-md text-muted">
              {t("home.cta.subtitle")}
            </p>
            <Link to="/auth/register" className="mt-8 inline-block">
              <Button className="px-10 py-3.5 text-base">{t("home.cta.button")}</Button>
            </Link>
          </motion.div>
        </section>

        <AdSlot slot="banner" format="horizontal" className="mb-14 h-24 w-full" />
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 py-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
        <p>{t("landing.footer")}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-4">
          <a href="/legal/privacidad.html" className="hover:text-fg hover:underline">{t("legal.privacy")}</a>
          <a href="/legal/cookies.html" className="hover:text-fg hover:underline">{t("legal.cookies")}</a>
          <Link to="/legal/terms" className="hover:text-fg hover:underline">{t("legal.terms")}</Link>
          <a href="mailto:searchroomie@gmail.com" className="hover:text-fg hover:underline">searchroomie@gmail.com</a>
        </div>
        <p className="mx-auto mt-4 max-w-2xl px-4 text-xs text-zinc-400">
          {t("home.footer_disclaimer")}
        </p>
      </footer>
    </div>
  );
}
