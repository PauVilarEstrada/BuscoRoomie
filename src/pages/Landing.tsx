import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import {
  Flame, MapPin, MessageCircle, Sun, Moon, Heart,
  Bell, Sparkles, ChevronDown, UserPlus, Handshake, Euro, Crown,
  Users, Star, BadgeCheck, Bookmark, Check, X,
  ShieldCheck, Languages, Calculator, FileText, Video, CalendarDays,
  Image as ImageIcon, Zap, Plane, GitCompare, BarChart3, Mail, Smartphone, Flag, Clock,
  Wand2, Bot, Eye,
} from "lucide-react";
import Logo from "../components/ui/Logo";
import Button from "../components/ui/Button";
import AdPlaceholder from "../components/ui/AdPlaceholder";
import LanguageSelect from "../components/ui/LanguageSelect";
import Modalidades from "../components/landing/Modalidades";
import SupportChat from "../components/support/SupportChat";
import Counter from "../components/landing/Counter";
import { PLANS, annualDiscount, type PlanTier } from "../lib/plans";
import { useThemeStore } from "../stores/themeStore";

/* ---------- animación de entrada reutilizable ---------- */
const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.5 },
};

/* ---------- mockup de móvil con swipe animado ---------- */
function PhoneMockup() {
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
        className="rounded-[2.2rem] border-8 border-zinc-900 bg-zinc-50 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
      >
        <div className="rounded-[1.6rem] p-3">
          {/* Tarjeta que hace swipe en bucle */}
          <motion.div
            animate={{ x: [0, 0, 90, 0], rotate: [0, 0, 8, 0], opacity: [1, 1, 0, 1] }}
            transition={{ duration: 4.5, times: [0, 0.55, 0.75, 0.76], repeat: Infinity, repeatDelay: 1 }}
            className="relative overflow-hidden rounded-2xl"
          >
            <div className="flex h-64 items-end bg-gradient-to-br from-brand-300 via-brand-400 to-brand-600 p-3 sm:h-72">
              <div>
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
                  Busco habitación
                </span>
                <p className="mt-1 font-bold text-white">Laura, 24</p>
                <p className="text-xs text-white/80">Gràcia · hasta 450 €/mes</p>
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
              className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-lg"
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
        className="absolute -right-6 top-10 rounded-2xl bg-white px-3 py-2 text-xs font-bold shadow-xl dark:bg-zinc-800"
      >
        🎉 ¡Es un match!
      </motion.div>
      <motion.div
        initial={{ opacity: 0, scale: 0 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.6, type: "spring", damping: 12 }}
        className="absolute -left-8 bottom-16 rounded-2xl bg-white px-3 py-2 text-xs shadow-xl dark:bg-zinc-800"
      >
        💬 "¿Cuándo puedo verlo?"
      </motion.div>
    </motion.div>
  );
}

/* ---------- FAQ ---------- */
const FAQS = [
  {
    q: "¿De verdad es gratis?",
    a: "Sí. Crear tu perfil, publicar tu habitación, buscar en el mapa, hacer match y chatear son gratis, sin tarjeta. El plan gratuito tiene límites diarios (10 likes, 3 chats, 1 Super Like) y algún anuncio. Si quieres más, hay suscripciones opcionales desde 2,99 €/mes.",
  },
  {
    q: "¿En qué se diferencia de un portal de pisos?",
    a: "Los portales enseñan habitaciones; nosotros te presentamos personas. El algoritmo de RoomMatch cruza presupuesto, zona, horarios, orden, tabaco, mascotas y ocupación para proponerte convivencias que funcionen, no solo camas libres.",
  },
  {
    q: "¿Cómo funciona el match?",
    a: "Como en Tinder: si tú das like a alguien y esa persona también te lo da, se desbloquea el chat. Desde Explorar también puedes enviar un mensaje directo sin esperar al match.",
  },
  {
    q: "¿Qué pasa si alguien se porta mal?",
    a: "Puedes bloquearlo desde el chat contándonos el motivo. Esas denuncias alimentan nuestro sistema de moderación: los perfiles con denuncias acumuladas son expulsados de la plataforma.",
  },
  {
    q: "¿Necesito pagar fianza o algo a BuscoRoomie?",
    a: "Jamás. No somos parte del alquiler ni tocamos dinero. Si alguien te pide un pago por adelantado en nombre de la app, es una estafa: bloquéalo y denúncialo.",
  },
  {
    q: "¿Funciona en toda España?",
    a: "Sí, en cualquier ciudad. El mapa y las zonas cubren todo el territorio; cuanta más gente haya en tu ciudad, mejores serán los matches.",
  },
  {
    q: "¿Qué diferencia hay entre los planes de pago?",
    a: "Plus (2,99 €/mes) te da 20 likes, 10 chats y 3 Super Likes al día, sin anuncios. Pro (4,99 €/mes) sube a 50 likes, 20 chats y 6 Super Likes, con máxima prioridad. Ambos incluyen ver quién te ha dado like, Boost diario, Passport mensual e insignia. Pagando por año ahorras. Puedes cancelar cuando quieras.",
  },
  {
    q: "¿Tengo que verificarme para usarla?",
    a: "Solo el correo electrónico es obligatorio. El teléfono es opcional, y verificarlo también. Si además subes tu documento de identidad, consigues la insignia máxima de confianza. Solo se permite una cuenta por correo y por teléfono.",
  },
  {
    q: "¿Puedo usarla si no hablo español?",
    a: "Sí. La app está completa en inglés, castellano, francés, alemán, árabe, catalán, euskera, gallego, chino mandarín e italiano. Además puedes traducir los mensajes del chat con un toque.",
  },
  {
    q: "¿Usáis inteligencia artificial?",
    a: "Sí, en dos sitios concretos. El asistente de perfil (incluido en Plus y Pro) convierte cuatro ideas sueltas en una biografía, puntúa tu perfil y te da consejos para mejorarlo. Y el asistente de ayuda, gratis para todos, responde tus dudas sobre la app al instante en tu idioma. Tus datos no se usan para entrenar ningún modelo y nunca publicamos nada en tu perfil sin que lo guardes tú.",
  },
  {
    q: "¿Cómo os contacto?",
    a: "Escribe a searchroomie@gmail.com. Puedes hacerlo de lunes a domingo, las 24 horas, y el equipo se pondrá en contacto contigo.",
  },
];

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="mx-auto max-w-2xl divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
      {FAQS.map((f, i) => (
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
                <p className="px-5 pb-4 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">{f.a}</p>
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

  const pasos = [
    { icon: UserPlus, title: "Crea tu perfil", desc: "2 minutos: quién eres, qué buscas y tus fotos." },
    { icon: Flame, title: "Swipea", desc: "Te proponemos perfiles ordenados por compatibilidad real." },
    { icon: Handshake, title: "Haz match", desc: "Like mutuo = chat desbloqueado al instante." },
    { icon: MessageCircle, title: "Habla y decide", desc: "Chat en tiempo real, quedad y cerrad la convivencia." },
  ];

  const featureGroups: { group: string; blurb: string; items: { icon: typeof Flame; title: string; desc: string }[] }[] = [
    {
      group: "Encuentra a la persona correcta",
      blurb: "No es cuestión de suerte: detrás de cada perfil que te enseñamos hay un cálculo real de compatibilidad.",
      items: [
        { icon: Sparkles, title: "Compatibilidad explicada", desc: "Cruzamos presupuesto, zona, orden, horarios, vida social, tabaco, mascotas, ocupación e idiomas — y te decimos por qué encajáis, no solo un número." },
        { icon: Flame, title: "RoomMatch: swipe real", desc: "Desliza con física natural, atajos de teclado, todas las fotos de cada perfil y celebración al hacer match. Deshaz el último swipe si te has equivocado." },
        { icon: Star, title: "Super Like", desc: "Uno al día para todo el mundo (más si tienes plan de pago). Destaca de verdad con quien de verdad te interesa." },
        { icon: X, title: "Deal-breakers", desc: "Marca tus líneas rojas — sin fumadores, admite mascotas, solo LGTBI-friendly — y esos perfiles no volverán a aparecerte." },
        { icon: Sparkles, title: "Top Picks del día", desc: "Una selección diaria de los perfiles con mayor afinidad contigo, calculada cada mañana." },
        { icon: Plane, title: "Passport", desc: "¿Te mudas a otra ciudad? Cambia tu zona de búsqueda y empieza a conocer gente allí antes de llegar." },
      ],
    },
    {
      group: "Anuncios de habitación como deben ser",
      blurb: "Fichas completas de verdad, con todo lo que necesitas saber antes de perder una tarde en una visita.",
      items: [
        { icon: MapPin, title: "Mapa de toda España", desc: "Madrid, Barcelona, Valencia, Sevilla, Bilbao, Málaga, Granada, Pamplona… con clusters, precio en el pin, buscador y la opción de dibujar tu propia zona de búsqueda." },
        { icon: FileText, title: "Ficha detallada", desc: "Metros cuadrados, planta, ascensor, orientación, certificado energético, gastos de comunidad, fianza, qué incluye el alquiler y cómo es la habitación." },
        { icon: Video, title: "Vídeo y tour virtual", desc: "Añade un vídeo del piso y una presentación tuya en vídeo. Se ve mucho mejor lo que es realmente el sitio." },
        { icon: CalendarDays, title: "Calendario de disponibilidad", desc: "Desde cuándo está libre y qué periodos no lo está. Nada de escribir para que te digan 'ya está alquilada'." },
        { icon: Calculator, title: "Calculadora de gastos", desc: "Alquiler, suministros, comunidad y fianza sumados por persona. Sabes el coste real antes de decidir." },
        { icon: BarChart3, title: "Precio medio de la zona", desc: "Te decimos si ese anuncio está por encima o por debajo de lo que se paga en el barrio." },
        { icon: GitCompare, title: "Comparador", desc: "Pon tus favoritos lado a lado y compara precio, tamaño, extras y compatibilidad de un vistazo." },
        { icon: Bookmark, title: "Favoritos, búsquedas y alertas", desc: "Guarda lo que te gusta, guarda tus filtros y recibe un aviso en cuanto salga algo que encaje o baje de precio." },
      ],
    },
    {
      group: "Habla, conoce y decide",
      blurb: "Del match a la convivencia hay muchas conversaciones. Te las ponemos fáciles.",
      items: [
        { icon: MessageCircle, title: "Chat en tiempo real", desc: "Mensajes al instante, 'escribiendo…', doble check al leer, envío de fotos y estado de activo ahora o reciente." },
        { icon: Languages, title: "Traducción de mensajes", desc: "¿Tu posible roomie escribe en otro idioma? Traduce cualquier mensaje con un toque. Ideal para Erasmus." },
        { icon: Sparkles, title: "Rompehielos", desc: "Se acabó el 'hola qué tal'. Te sugerimos primeras frases basadas en lo que tenéis en común." },
        { icon: Users, title: "Grupos con enlace de invitación", desc: "Monta tu equipo para alquilar juntos, invita compartiendo un enlace, chat grupal, reglas de la casa y reparto de gastos." },
        { icon: CalendarDays, title: "Visitas desde el chat", desc: "Propón día y hora sin salir de la conversación, y la otra persona acepta o propone otra." },
        { icon: FileText, title: "Solicitudes formales", desc: "Si ofreces habitación, recibe solicitudes ordenadas con la documentación que pidas, y acepta o rechaza con un aviso automático." },
        { icon: Heart, title: "Modo pareja", desc: "Buscáis los dos juntos manteniendo cada uno su perfil: anuncios conjuntos, chats compartidos y aparecéis como pareja." },
        { icon: Star, title: "Reseñas", desc: "Valora de 1 a 5 estrellas a quien hayas conocido de verdad — solo tras match o conversación, para que ninguna reseña sea falsa." },
      ],
    },
    {
      group: "Tuyo y bajo control",
      blurb: "Tú decides qué se ve, cuándo te molestamos y con quién hablas.",
      items: [
        { icon: Bell, title: "Notificaciones y No molestar", desc: "Avisos al momento de likes, matches y mensajes, y modo No molestar que se desactiva solo a las 8:00 de la mañana." },
        { icon: Smartphone, title: "Funciona como app", desc: "Instálala en el móvil desde el navegador y recibe notificaciones push. No ocupa nada y no hace falta tienda de aplicaciones." },
        { icon: Languages, title: "10 idiomas", desc: "Inglés, castellano, francés, alemán, árabe, catalán, euskera, gallego, chino mandarín e italiano. Todo el flujo, no solo el menú." },
        { icon: Moon, title: "Modo claro y oscuro", desc: "Diseño pensado para el móvil, también horizontal, con tema claro u oscuro según tu gusto o el de tu sistema." },
        { icon: BadgeCheck, title: "Insignias", desc: "Perfil verificado, veteranía, reseñas, popularidad, embajador… se ganan usando la app bien, no pagando." },
        { icon: Bot, title: "Ayuda al instante con IA", desc: "Un asistente que responde tus dudas sobre la app a cualquier hora y en tu idioma. Si no sabe algo, te lo dice y te pone en contacto con el equipo." },
        { icon: Zap, title: "Búsquedas listas para ti", desc: "Cerca del metro, cerca de tu universidad, modo Erasmus, temporada corta, idioma de la casa, edad de los compañeros, LGTBI-friendly." },
      ],
    },
  ];

  const trust = [
    { icon: BadgeCheck, title: "Verificación por niveles", desc: "Email, teléfono y documento de identidad. Cuanto más verificado, más visible es tu insignia y más confianza generas. Solo el email es obligatorio." },
    { icon: ShieldCheck, title: "Una cuenta por persona", desc: "Un solo perfil por email y por teléfono. Nada de cuentas duplicadas ni de volver a entrar tras ser expulsado." },
    { icon: ImageIcon, title: "Fotos revisadas", desc: "Moderación automática de imágenes y detección de fotos duplicadas o robadas dentro de la plataforma." },
    { icon: Flag, title: "Denuncia y bloqueo", desc: "Denunciar está siempre disponible, desde la tarjeta o el perfil. Bloquear requiere indicar el motivo, y cada caso se revisa." },
    { icon: Euro, title: "Nunca pedimos dinero por un piso", desc: "No gestionamos alquileres, ni fianzas, ni reservas. Si alguien te pide dinero por adelantado, denúncialo." },
    { icon: Clock, title: "Tiempo de respuesta visible", desc: "Ves cuánto tarda cada persona en contestar y cuándo se conectó por última vez. Menos mensajes al vacío." },
  ];

  return (
    <div className="min-h-dvh overflow-x-hidden">
      {/* Chatbot de soporte */}
      <SupportChat />

      {/* Anuncios laterales (solo pantallas muy anchas) */}
      <div className="fixed top-28 left-4 hidden 2xl:block">
        <AdPlaceholder className="h-[600px] w-40" />
      </div>
      <div className="fixed top-28 right-4 hidden 2xl:block">
        <AdPlaceholder className="h-[600px] w-40" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/60 bg-zinc-50/80 backdrop-blur dark:border-zinc-800/60 dark:bg-zinc-950/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 md:flex dark:text-zinc-400">
            <a href="#modalidades" className="hover:text-brand-500">Modalidades</a>
            <a href="#funciones" className="hover:text-brand-500">Funciones</a>
            <a href="#ia" className="hover:text-brand-500">IA</a>
            <a href="#seguridad" className="hover:text-brand-500">Seguridad</a>
            <a href="#planes" className="hover:text-brand-500">Planes</a>
            <a href="#faq" className="hover:text-brand-500">FAQ</a>
            <a href="#contacto" className="hover:text-brand-500">Contacto</a>
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSelect compact />
            <button onClick={toggleTheme} aria-label="Cambiar tema"
              className="grid h-9 w-9 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800">
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link to="/auth/login" className="hidden sm:block">
              <Button variant="ghost">{t("landing.cta_login")}</Button>
            </Link>
            <Link to="/auth/register">
              <Button>{t("landing.cta_register")}</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4">
        {/* ===== HERO ===== */}
        <section className="grid items-center gap-10 py-14 md:grid-cols-2 md:py-20">
          <div>
            <motion.span
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
            >
              <Euro size={13} /> 100% gratis · España
            </motion.span>
            <motion.h1
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
              className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl"
            >
              El match perfecto no es solo la habitación.{" "}
              <span className="bg-gradient-to-r from-brand-500 to-brand-400 bg-clip-text text-transparent">
                Es el roomie.
              </span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}
              className="mt-5 max-w-lg text-lg text-zinc-600 dark:text-zinc-400"
            >
              Swipea como en Tinder, pero para encontrar habitación, roomie o grupo con quien
              alquilar. Nuestro algoritmo cruza presupuesto, zona y estilo de vida para que
              convivas con gente que encaja contigo.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
              className="mt-8 flex flex-col gap-3 sm:flex-row"
            >
              <Link to="/auth/register">
                <Button className="w-full px-8 py-3 text-base sm:w-auto">Registrarse gratis</Button>
              </Link>
              <Link to="/auth/login">
                <Button variant="secondary" className="w-full px-8 py-3 text-base sm:w-auto">
                  Iniciar sesión
                </Button>
              </Link>
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
              className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-zinc-500 dark:text-zinc-400"
            >
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-emerald-500" /> Sin tarjeta</span>
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-emerald-500" /> Sin comisiones</span>
              <span className="inline-flex items-center gap-1.5"><Check size={15} className="text-emerald-500" /> Cancela cuando quieras</span>
            </motion.div>
          </div>
          <PhoneMockup />
        </section>

        {/* ===== MODALIDADES ===== */}
        <section id="modalidades" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Tres formas de encontrar tu sitio</h2>
            <p className="mx-auto mt-3 max-w-xl text-zinc-500 dark:text-zinc-400">
              Sea cual sea tu situación, hay un camino para ti. Y si cambia, puedes cambiar de
              modalidad cuando quieras desde tu perfil.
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
              { to: 3, suffix: "", label: "modalidades" },
              { to: 15, suffix: "+", label: "criterios de compatibilidad" },
              { to: 10, suffix: "", label: "idiomas" },
              { to: 0, prefix: "", suffix: " €", label: "de comisión" },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-3xl font-extrabold text-brand-500">
                  <Counter to={s.to} suffix={s.suffix} prefix={s.prefix ?? ""} />
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{s.label}</p>
              </div>
            ))}
          </motion.div>
        </section>

        {/* ===== CÓMO FUNCIONA ===== */}
        <section id="como-funciona" className="scroll-mt-24 py-14">
          <motion.h2 {...fadeUp} className="mb-10 text-center text-3xl font-extrabold tracking-tight sm:text-4xl">
            De cero a roomie en 4 pasos
          </motion.h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {pasos.map(({ icon: Icon, title, desc }, i) => (
              <motion.div key={title} {...fadeUp} transition={{ duration: 0.5, delay: i * 0.1 }} className="relative rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <span className="absolute top-4 right-5 text-4xl font-extrabold text-zinc-100 dark:text-zinc-800">
                  {i + 1}
                </span>
                <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                  <Icon size={22} />
                </span>
                <h3 className="font-bold">{title}</h3>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ===== FEATURES ===== */}
        <section id="funciones" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-12 text-center">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Todo lo que hace BuscoRoomie
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-zinc-500 dark:text-zinc-400">
              Lo esencial es gratis para siempre. Esto es, punto por punto, lo que te encuentras dentro.
            </p>
          </motion.div>

          <div className="flex flex-col gap-14">
            {featureGroups.map((g) => (
              <div key={g.group}>
                <motion.div {...fadeUp} className="mb-6">
                  <h3 className="text-xl font-extrabold tracking-tight sm:text-2xl">{g.group}</h3>
                  <p className="mt-1.5 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">{g.blurb}</p>
                </motion.div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {g.items.map(({ icon: Icon, title, desc }, i) => (
                    <motion.div key={title} {...fadeUp} transition={{ duration: 0.45, delay: (i % 3) * 0.06 }}
                      className="rounded-3xl border border-zinc-200 bg-white p-6 transition-shadow hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                      <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                        <Icon size={22} />
                      </span>
                      <h4 className="font-bold">{title}</h4>
                      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{desc}</p>
                    </motion.div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ===== INTELIGENCIA ARTIFICIAL ===== */}
        <section id="ia" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
              <Sparkles size={13} /> Inteligencia artificial
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Con IA donde de verdad{" "}
              <span className="bg-gradient-to-r from-brand-500 to-brand-400 bg-clip-text text-transparent">
                te sirve
              </span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-zinc-500 dark:text-zinc-400">
              Nada de humo. Dos cosas concretas: una que te escribe el perfil y otra que te
              resuelve las dudas al momento.
            </p>
          </motion.div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Asistente de perfil */}
            <motion.div {...fadeUp}
              className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 p-7 text-white">
              <span className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/10" />
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20 backdrop-blur">
                <Wand2 size={24} />
              </span>
              <h3 className="mt-5 text-xl font-bold">Asistente de perfil</h3>
              <p className="mt-2 text-sm text-white/90">
                ¿Te quedas en blanco delante del cuadro de la biografía? Suelta cuatro ideas
                sueltas y te escribe tres versiones en tu idioma, le pone nota a tu perfil y te
                dice exactamente qué cambiar para recibir más respuestas.
              </p>
              <ul className="mt-4 space-y-1.5 text-sm text-white/90">
                <li className="flex items-center gap-2"><Check size={14} /> Tres propuestas con tonos distintos</li>
                <li className="flex items-center gap-2"><Check size={14} /> Nota de perfil de 0 a 100</li>
                <li className="flex items-center gap-2"><Check size={14} /> Consejos concretos, no genéricos</li>
                <li className="flex items-center gap-2"><Check size={14} /> Tú editas y decides qué se publica</li>
              </ul>
              <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-amber-400/90 px-3.5 py-1.5 text-xs font-bold text-amber-950">
                <Crown size={13} /> Incluido en Plus y Pro
              </span>
            </motion.div>

            {/* Chatbot de ayuda */}
            <motion.div {...fadeUp} transition={{ duration: 0.5, delay: 0.08 }}
              className="rounded-3xl border border-zinc-200 bg-white p-7 dark:border-zinc-800 dark:bg-zinc-900">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
                <Bot size={24} />
              </span>
              <h3 className="mt-5 text-xl font-bold">Asistente de ayuda</h3>
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                Pregúntale lo que quieras sobre la app y te contesta al instante, en tu idioma y a
                cualquier hora. Y cuando no sabe algo, te lo dice claramente y te pone en contacto
                con el equipo en vez de inventarse una respuesta.
              </p>
              <ul className="mt-4 space-y-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                <li className="flex items-center gap-2"><Check size={14} className="text-emerald-500" /> Respuesta inmediata, 24 h</li>
                <li className="flex items-center gap-2"><Check size={14} className="text-emerald-500" /> En los 10 idiomas de la app</li>
                <li className="flex items-center gap-2"><Check size={14} className="text-emerald-500" /> Nunca se inventa nada</li>
                <li className="flex items-center gap-2"><Check size={14} className="text-emerald-500" /> Te deriva al equipo si hace falta</li>
              </ul>
              <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                <Check size={13} /> Gratis para todo el mundo
              </span>
            </motion.div>
          </div>

          <motion.p {...fadeUp} className="mx-auto mt-6 max-w-2xl text-center text-sm text-zinc-400">
            Tus datos no se usan para entrenar ningún modelo, y nunca enviamos tu correo, tu
            teléfono ni tu documento de identidad. La IA propone: publicar, publicas tú.
          </motion.p>
        </section>

        {/* ===== SEGURIDAD Y CONFIANZA ===== */}
        <section id="seguridad" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <ShieldCheck size={13} /> Confianza
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Vas a vivir con esta gente
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-zinc-500 dark:text-zinc-400">
              Por eso nos tomamos la seguridad en serio: verificación, moderación y reglas claras para
              que sepas con quién estás hablando.
            </p>
          </motion.div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {trust.map(({ icon: Icon, title, desc }, i) => (
              <motion.div key={title} {...fadeUp} transition={{ duration: 0.45, delay: (i % 3) * 0.06 }}
                className="rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                  <Icon size={22} />
                </span>
                <h3 className="font-bold">{title}</h3>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ===== PLANES ===== */}
        <section id="planes" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
              <Crown size={13} /> Empieza gratis, mejora si quieres
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Elige tu plan</h2>
            <p className="mx-auto mt-3 max-w-xl text-zinc-500 dark:text-zinc-400">
              El plan <strong>Free</strong> ya te deja buscar, hacer match y chatear. Los de pago te dan
              más likes, más chats, más Super Likes y quitan los anuncios.
            </p>
          </motion.div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(["free", "lite", "plus", "pro"] as PlanTier[]).map((id, i) => {
              const plan = PLANS[id];
              return (
                <motion.div key={id} {...fadeUp} transition={{ duration: 0.5, delay: i * 0.08 }}
                  className={`relative flex flex-col rounded-3xl border p-6 ${
                    plan.highlight
                      ? "border-brand-500 bg-white shadow-xl dark:bg-zinc-900"
                      : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                  }`}>
                  {plan.highlight && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-500 px-3 py-0.5 text-[11px] font-bold text-white">
                      MÁS POPULAR
                    </span>
                  )}
                  <div className="flex items-center gap-2">
                    {id === "free" ? <Sparkles size={18} className="text-zinc-400" />
                      : id === "lite" ? <Zap size={18} className="text-amber-500" />
                      : id === "plus" ? <Star size={18} className="text-brand-500" fill="currentColor" />
                      : <Crown size={18} className="text-amber-500" />}
                    <h3 className="text-lg font-bold">{plan.name}</h3>
                  </div>
                  <p className="mt-2 text-3xl font-extrabold">
                    {plan.monthly === 0 ? "Gratis" : (
                      <>{plan.monthly.toFixed(2).replace(".", ",")} €<span className="text-sm font-medium text-zinc-400"> /mes</span></>
                    )}
                  </p>
                  {plan.annual > 0 && (
                    <p className="text-xs font-semibold text-emerald-500">
                      o {plan.annual.toFixed(2).replace(".", ",")} €/año · ahorra {annualDiscount(plan)}%
                    </p>
                  )}
                  <ul className="mt-5 flex flex-1 flex-col gap-2 text-sm">
                    <li className="flex items-center gap-2">
                      {plan.limits.ads ? <X size={15} className="text-zinc-400" /> : <Check size={15} className="text-emerald-500" />}
                      {plan.limits.ads ? "Con anuncios" : "Sin anuncios"}
                    </li>
                    <li className="flex items-center gap-2"><Flame size={15} className="text-brand-500" />{plan.limits.likes} likes al día</li>
                    <li className="flex items-center gap-2"><MessageCircle size={15} className="text-brand-500" />{plan.limits.chats} inicios de chat al día</li>
                    <li className="flex items-center gap-2"><Star size={15} className="text-sky-500" />{plan.limits.supers} Super Like{plan.limits.supers > 1 ? "s" : ""} al día</li>
                    {id !== "free" && <li className="flex items-center gap-2"><Zap size={15} className="text-amber-500" />Boost: destaca 30 min (1 al día)</li>}
                    {id !== "free" && <li className="flex items-center gap-2"><BadgeCheck size={15} className="text-brand-500" />Insignia en tu perfil</li>}
                    {(id === "plus" || id === "pro") && (
                      <li className="flex items-center gap-2 font-semibold text-brand-600 dark:text-brand-400">
                        <Sparkles size={15} className="text-brand-500" />Asistente de perfil con IA
                      </li>
                    )}
                    {(id === "plus" || id === "pro") && <li className="flex items-center gap-2"><Heart size={15} className="text-brand-500" />Ver quién te ha dado like</li>}
                    {(id === "plus" || id === "pro") && <li className="flex items-center gap-2"><Plane size={15} className="text-sky-500" />Passport extra cada mes</li>}
                    {id === "pro" && <li className="flex items-center gap-2"><Eye size={15} className="text-amber-500" />Exclusivo: ve quién ha visitado tu perfil</li>}
                    {id === "pro" && <li className="flex items-center gap-2"><Sparkles size={15} className="text-amber-500" />Prioridad máxima en el orden de perfiles</li>}
                    {id === "free" && <li className="flex items-center gap-2"><Check size={15} className="text-emerald-500" />Mapa, grupos, favoritos y chat incluidos</li>}
                    {id === "lite" && <li className="flex items-center gap-2 text-zinc-400"><X size={15} />Sin asistente de IA (solo Plus y Pro)</li>}
                  </ul>
                  <Link to={id === "free" ? "/auth/register" : "/pricing"} className="mt-6">
                    <Button variant={plan.highlight ? "primary" : "secondary"} className="w-full">
                      {id === "free" ? "Registrarse gratis" : `Elegir ${plan.name}`}
                    </Button>
                  </Link>
                </motion.div>
              );
            })}
          </div>
          <p className="mt-5 text-center text-sm text-zinc-400">
            Todos los planes incluyen match ilimitado, chat, mapa y grupos. Los límites diarios se reinician a las 11:00.{" "}
            <Link to="/pricing" className="font-semibold text-brand-500 hover:underline">Ver comparativa completa</Link>
          </p>
        </section>

        {/* ===== POR QUÉ GRATIS ===== */}
        <section id="gratis" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp}
            className="mx-auto max-w-3xl rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 p-8 text-white sm:p-12">
            <h2 className="text-3xl font-extrabold tracking-tight">¿Por qué es gratis?</h2>
            <p className="mt-4 text-white/90">
              Porque buscar casa ya es bastante caro. Con el plan gratuito puedes crear tu perfil,
              publicar tu habitación, buscar en el mapa, hacer match y chatear. <strong>Sin
              comisiones y sin tarjeta.</strong>
            </p>
            <p className="mt-3 text-white/90">
              Nos sostenemos con <strong>publicidad discreta</strong> y con <strong>suscripciones
              opcionales</strong> desde 2,99 €/mes para quien quiera más likes, más chats y navegar
              sin anuncios. Nosotros solo ponemos en contacto a las personas: no tenemos pisos, no
              gestionamos alquileres y no cobramos nada por ellos.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm font-semibold">
              <span className="rounded-full bg-white/15 px-4 py-2 backdrop-blur">✓ Match ilimitado</span>
              <span className="rounded-full bg-white/15 px-4 py-2 backdrop-blur">✓ Chat sin restricciones</span>
              <span className="rounded-full bg-white/15 px-4 py-2 backdrop-blur">✓ Mapa completo</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/90 px-4 py-2 text-amber-950">
                <Crown size={14} /> Premium: swipes ilimitados, sin anuncios
              </span>
            </div>
          </motion.div>
        </section>

        {/* ===== FAQ ===== */}
        <section id="faq" className="scroll-mt-24 py-14">
          <motion.h2 {...fadeUp} className="mb-8 text-center text-3xl font-extrabold tracking-tight sm:text-4xl">
            Preguntas frecuentes
          </motion.h2>
          <motion.div {...fadeUp}>
            <Faq />
          </motion.div>
        </section>

        {/* ===== CONTACTO ===== */}
        <section id="contacto" className="scroll-mt-24 py-14">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
              <Mail size={13} /> Contacto
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">¿Hablamos?</h2>
            <p className="mx-auto mt-3 max-w-xl text-zinc-500 dark:text-zinc-400">
              Dudas, problemas con tu cuenta, sugerencias o cualquier otra cosa. Escríbenos y el
              equipo se pondrá en contacto contigo.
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
                <h3 className="mt-5 text-xl font-bold">Escríbenos por correo</h3>
                <p className="mt-1.5 text-white/90">
                  Es la vía directa con el equipo. Cuéntanos qué necesitas y te respondemos.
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
                <h3 className="font-bold">De lunes a domingo, 24 h</h3>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Puedes escribirnos a cualquier hora, todos los días del año. Leemos todos los
                  correos y el equipo se pondrá en contacto contigo.
                </p>
              </div>
              <div className="flex-1 rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
                <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                  <ShieldCheck size={22} />
                </span>
                <h3 className="font-bold">¿Quieres denunciar algo?</h3>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Si ya tienes cuenta, es más rápido usar el botón de denunciar dentro de la app. Si
                  no, escríbenos con todo el detalle que puedas.
                </p>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ===== CTA FINAL ===== */}
        <section className="py-16 text-center">
          <motion.div {...fadeUp}>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Tu próximo hogar empieza con un{" "}
              <span className="bg-gradient-to-r from-brand-500 to-brand-400 bg-clip-text text-transparent">swipe</span>
            </h2>
            <p className="mx-auto mt-3 max-w-md text-zinc-500 dark:text-zinc-400">
              Crear tu perfil lleva 2 minutos. Encontrar al roomie adecuado puede cambiarte el año.
            </p>
            <Link to="/auth/register" className="mt-8 inline-block">
              <Button className="px-10 py-3.5 text-base">Crear mi perfil gratis</Button>
            </Link>
          </motion.div>
        </section>

        <AdPlaceholder className="mb-14 h-24 w-full" />
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 py-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
        <p>{t("landing.footer")}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-4">
          <a href="/legal/privacidad.html" className="hover:text-brand-500 hover:underline">{t("legal.privacy")}</a>
          <a href="/legal/cookies.html" className="hover:text-brand-500 hover:underline">{t("legal.cookies")}</a>
          <Link to="/legal/terms" className="hover:text-brand-500 hover:underline">{t("legal.terms")}</Link>
          <a href="mailto:searchroomie@gmail.com" className="hover:text-brand-500 hover:underline">searchroomie@gmail.com</a>
        </div>
        <p className="mx-auto mt-4 max-w-2xl px-4 text-xs text-zinc-400">
          BuscoRoomie pone en contacto a personas que buscan piso o compañero de piso. No somos una
          agencia inmobiliaria: no gestionamos alquileres, ni cobramos comisiones, ni intervenimos en
          los contratos. Nuestras suscripciones solo dan ventajas dentro de la app.
        </p>
      </footer>
    </div>
  );
}
