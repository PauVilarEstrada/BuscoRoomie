import { tx } from "../lib/tx";
import { useEffect, useState } from "react";
import { Copy, GraduationCap, Megaphone, Rocket, Sparkles, Users } from "lucide-react";
import Logo from "../components/ui/Logo";
import Button, { ButtonLink } from "../components/ui/Button";
import { Field, Select, TextInput, inputClass } from "../components/ui/forms";
import { ApiError } from "../lib/api";
import { UNIVERSITIES, universityLabel } from "../lib/universities";
import { METROS } from "../lib/cities";
import { applyAmbassador, getAmbassadorState, type AmbassadorState } from "../services/ambassadorService";
import { useAuthStore } from "../stores/authStore";

const PERKS = [
  { icon: Sparkles, title: tx("Insignia de embajador/a"), text: tx("Visible en tu perfil y en tus tarjetas de RoomMatch.") },
  { icon: Rocket, title: tx("5 Boosts al empezar"), text: tx("Y uno más por cada persona que se registre con tu enlace.") },
  { icon: Users, title: tx("Acceso anticipado"), text: tx("Pruebas las novedades antes que nadie y nos ayudas a decidir.") },
  { icon: Megaphone, title: tx("Línea directa con el equipo"), text: tx("Tus propuestas y las de tu universidad llegan sin filtros.") },
];
const OTHER = "__other";
const COPIED_MS = 2000;

/** Programa de embajadores universitarios: información pública y solicitud. */
export default function Ambassadors() {
  const { user, init } = useAuthStore();
  const [state, setState] = useState<AmbassadorState | null>(null);
  const [uni, setUni] = useState("");
  const [otherUni, setOtherUni] = useState("");
  const [motivation, setMotivation] = useState("");
  const [instagram, setInstagram] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void init();
  }, [init]);
  useEffect(() => {
    if (!user) return;
    void (async () => setState(await getAmbassadorState().catch(() => null)))();
  }, [user]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const u = UNIVERSITIES.find((x) => x.id === uni);
    const university = uni === OTHER ? otherUni.trim() : u ? `${u.name} · ${u.campus}` : "";
    setBusy(true);
    setError(null);
    try {
      await applyAmbassador({ university, motivation, instagram: instagram.trim() || null });
      setState(await getAmbassadorState());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tx("No se pudo enviar la solicitud."));
    } finally {
      setBusy(false);
    }
  }

  const link = state?.referral_code ? `${window.location.origin}/?ref=${state.referral_code}` : "";
  async function copy() {
    await navigator.clipboard.writeText(link).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), COPIED_MS);
  }
  const app = state?.application;

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Logo to={user ? "/app" : "/"} />
        {!user && <ButtonLink to="/auth/register" size="sm">{tx("Regístrate gratis")}</ButtonLink>}
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-16">
        <section className="py-10 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><GraduationCap size={28} /></span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">{tx("Embajadores de Convivo")}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-lg text-muted">
            {tx("Ayuda a tus compañeros de universidad a encontrar piso y gente con quien convivir bien, sin estafas ni comisiones.")}
          </p>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          {PERKS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card flex gap-3 p-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><Icon size={20} /></span>
              <div><h2 className="font-semibold">{title}</h2><p className="text-sm text-muted">{text}</p></div>
            </div>
          ))}
        </section>

        <section className="card mx-auto mt-8 max-w-xl p-6">
          {!user && (
            <div className="text-center">
              <h2 className="text-lg font-semibold">{tx("¿Te apuntas?")}</h2>
              <p className="mt-1 text-sm text-muted">{tx("Crea tu cuenta gratis y vuelve a esta página para enviar tu solicitud.")}</p>
              <ButtonLink to="/auth/register" className="mt-4">{tx("Crear cuenta")}</ButtonLink>
            </div>
          )}
          {user && app?.status === "approved" && (
            <div>
              <h2 className="text-lg font-semibold">{tx("¡Eres embajador/a! 🎉")}</h2>
              <p className="mt-1 text-sm text-muted">{tx("Comparte tu enlace en los grupos de tu facultad, residencia o Erasmus.")}</p>
              <div className="mt-4 flex gap-2">
                <TextInput readOnly value={link} aria-label={tx("Tu enlace")} />
                <Button onClick={() => void copy()}><Copy size={16} /> {copied ? tx("Copiado") : tx("Copiar")}</Button>
              </div>
              <p className="mt-4 text-3xl font-extrabold">{state?.referrals ?? 0}</p>
              <p className="text-sm text-muted">{tx("personas se han registrado con tu enlace")}</p>
            </div>
          )}
          {user && app?.status === "pending" && (
            <div className="text-center">
              <h2 className="text-lg font-semibold">{tx("Solicitud enviada")}</h2>
              <p className="mt-1 text-sm text-muted">{tx("La revisamos en unos días y te avisaremos en la app y por email.")}</p>
            </div>
          )}
          {user && (!app || app.status === "rejected") && (
            <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
              <h2 className="text-lg font-semibold">{tx("Solicitar ser embajador/a")}</h2>
              {app?.status === "rejected" && <p className="text-sm text-muted">{tx("Tu solicitud anterior no se aprobó. Puedes volver a intentarlo.")}</p>}
              <Field label={tx("Universidad y campus")}>
                <Select required value={uni} onChange={(e) => setUni(e.target.value)}>
                  <option value="">{tx("Elige…")}</option>
                  {METROS.map((m) => (
                    <optgroup key={m.id} label={m.name}>
                      {UNIVERSITIES.filter((u) => u.city === m.id).map((u) => <option key={u.id} value={u.id}>{universityLabel(u)}</option>)}
                    </optgroup>
                  ))}
                  <option value={OTHER}>{tx("Otra universidad")}</option>
                </Select>
              </Field>
              {uni === OTHER && (
                <Field label={tx("Nombre de tu universidad")}>
                  <TextInput required minLength={2} value={otherUni} onChange={(e) => setOtherUni(e.target.value)} />
                </Field>
              )}
              <Field label={tx("¿Por qué quieres ser embajador/a? (opcional)")}>
                <textarea rows={3} maxLength={1000} value={motivation} onChange={(e) => setMotivation(e.target.value)} className={inputClass} />
              </Field>
              <Field label={tx("Instagram (opcional)")}>
                <TextInput placeholder="@usuario" value={instagram} onChange={(e) => setInstagram(e.target.value)} />
              </Field>
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <Button type="submit" loading={busy}>{tx("Enviar solicitud")}</Button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
