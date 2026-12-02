import { tx } from "../../lib/tx";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Laptop, LogOut, MailWarning, ShieldCheck, Smartphone } from "lucide-react";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { Field, TextInput } from "../ui/forms";
import PasswordField from "../auth/PasswordField";
import MfaSetup from "../auth/MfaSetup";
import PasskeyList from "./PasskeyList";
import { api, ApiError } from "../../lib/api";
import { useAuthStore } from "../../stores/authStore";
import { resendEmailVerification } from "../../services/verificationService";

interface Session {
  id: string;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
  last_seen_at: string;
  current: boolean;
}


// Detecta móvil en el user-agent: "iPhone", "Android" sí; "Windows NT" no.
// https://regex101.com/?flavor=javascript&regex=iphone%7Candroid%7Cmobile&flags=i&testString=Mozilla%2F5.0%20(iPhone)%0AWindows%20NT
const MOBILE_UA = /iphone|android|mobile/i;
// Navegador principal del user-agent: "Firefox/120" → "Firefox"; "curl/8" no casa.
// https://regex101.com/?flavor=javascript&regex=(Edg%7CChrome%7CFirefox%7CSafari)%5C%2F&testString=Firefox%2F120%0Acurl%2F8
const BROWSER_UA = /(Edg|Chrome|Firefox|Safari)\//;

function describeAgent(ua: string | null): { label: string; mobile: boolean } {
  if (!ua) return { label: tx("Dispositivo desconocido"), mobile: false };
  const browser = BROWSER_UA.exec(ua)?.[1]?.replace("Edg", "Edge") ?? tx("Navegador");
  return { label: `${browser} · ${MOBILE_UA.test(ua) ? "móvil" : "ordenador"}`, mobile: MOBILE_UA.test(ua) };
}

const errorText = (err: unknown) => (err instanceof ApiError ? err.message : tx("Algo ha fallado. Inténtalo de nuevo."));

/** Seguridad de la cuenta: contraseña, verificación en dos pasos, sesiones y email. */
export default function SecuritySettings() {
  const user = useAuthStore((s) => s.user);
  const refresh = useAuthStore((s) => s.refresh);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [mfaOpen, setMfaOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setSessions(await api.get<Session[]>("/auth/sessions").catch(() => []));
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  async function revoke(id: string) {
    await api.del(`/auth/sessions/${id}`);
    await loadSessions();
  }

  async function revokeOthers() {
    await api.post("/auth/sessions/revoke-others");
    await loadSessions();
    setNotice(tx("Se ha cerrado la sesión en el resto de dispositivos."));
  }

  async function resend() {
    const mailEnabled = await resendEmailVerification().catch(() => false);
    setNotice(mailEnabled ? tx("Te hemos enviado el enlace de confirmación.") : tx("El envío de correos aún no está activo."));
  }

  if (!user) return null;

  return (
    <section className="card p-5">
      <h2 className="mb-4 flex items-center gap-2 font-semibold"><ShieldCheck size={18} className="text-brand-600 dark:text-brand-300" /> {tx("Seguridad")}</h2>

      <div className="divide-y divide-line">
        <Row
          icon={<MailWarning size={18} />}
          title={user.email}
          subtitle={user.emailConfirmed ? tx("Email confirmado") : tx("Email sin confirmar")}
          action={user.emailConfirmed ? <CheckCircle2 className="text-emerald-500" size={20} /> : <Button size="sm" variant="outline" onClick={() => void resend()}>{tx("Reenviar")}</Button>}
        />
        <Row
          icon={<KeyRound size={18} />}
          title={tx("Contraseña")}
          subtitle={tx("Cámbiala si crees que alguien la conoce")}
          action={<Button size="sm" variant="outline" onClick={() => setPwdOpen(true)}>{tx("Cambiar")}</Button>}
        />
        <Row
          icon={<Smartphone size={18} />}
          title={tx("Verificación en dos pasos")}
          subtitle={user.mfaEnabled ? tx("Activada con app de autenticación") : tx("Añade un código de tu móvil al iniciar sesión")}
          action={user.mfaEnabled
            ? (user.isAdmin ? <CheckCircle2 className="text-emerald-500" size={20} /> : <Button size="sm" variant="ghost" onClick={() => setDisableOpen(true)}>{tx("Desactivar")}</Button>)
            : <Button size="sm" onClick={() => setMfaOpen(true)}>{tx("Activar")}</Button>}
        />
        {user.isAdmin && user.mfaEnabled && (
          <p className="pb-2 text-xs text-subtle">{tx("Como administrador, la verificación en dos pasos es obligatoria y no se puede desactivar.")}</p>
        )}
      </div>

      <PasskeyList />

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-muted">{tx("Sesiones abiertas")}</h3>
          {sessions.length > 1 && <button onClick={() => void revokeOthers()} className="text-sm font-medium text-red-600 hover:underline">{tx("Cerrar las demás")}</button>}
        </div>
        <ul className="space-y-2">
          {sessions.map((s) => {
            const agent = describeAgent(s.user_agent);
            return (
              <li key={s.id} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
                {agent.mobile ? <Smartphone size={18} className="text-muted" /> : <Laptop size={18} className="text-muted" />}
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium">{agent.label} {s.current && <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">{tx("Esta sesión")}</span>}</span>
                  <span className="block text-xs text-subtle">{tx("Última actividad:")}{" "}{new Date(s.last_seen_at).toLocaleString()}</span>
                </span>
                {!s.current && (
                  <button onClick={() => void revoke(s.id)} aria-label={tx("Cerrar sesión en este dispositivo")} className="grid h-8 w-8 place-items-center rounded-full text-subtle hover:bg-surface hover:text-red-600"><LogOut size={16} /></button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {notice && <p className="mt-4 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700 dark:bg-brand-500/10 dark:text-brand-200">{notice}</p>}

      <ChangePasswordModal open={pwdOpen} onClose={() => setPwdOpen(false)} onDone={() => { setPwdOpen(false); setNotice(tx("Contraseña actualizada. Hemos cerrado el resto de sesiones.")); void loadSessions(); }} />
      <EnableMfaModal open={mfaOpen} onClose={() => { setMfaOpen(false); void refresh(); }} />
      <DisableMfaModal open={disableOpen} onClose={() => setDisableOpen(false)} onDone={() => { setDisableOpen(false); void refresh(); }} />
    </section>
  );
}

function Row({ icon, title, subtitle, action }: { icon: React.ReactNode; title: string; subtitle: string; action: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="block text-xs text-subtle">{subtitle}</span>
      </span>
      {action}
    </div>
  );
}

function ChangePasswordModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function save() {
    setError(null);
    setLoading(true);
    try {
      await api.post("/auth/password", { current, next });
      setCurrent("");
      setNext("");
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={tx("Cambiar contraseña")}>
      <div className="space-y-4">
        <PasswordField label={tx("Contraseña actual")} value={current} onChange={setCurrent} autoComplete="current-password" />
        <PasswordField label={tx("Contraseña nueva")} value={next} onChange={setNext} autoComplete="new-password" showStrength />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button className="w-full" onClick={() => void save()} loading={loading} disabled={!current || !next}>{tx("Guardar")}</Button>
      </div>
    </Modal>
  );
}

function EnableMfaModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={tx("Verificación en dos pasos")}>
      {open && <MfaSetup onDone={onClose} />}
    </Modal>
  );
}

function DisableMfaModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function disable() {
    setError(null);
    setLoading(true);
    try {
      await api.post("/auth/mfa/disable", { password, code });
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={tx("Desactivar verificación en dos pasos")}>
      <div className="space-y-4">
        <PasswordField label={tx("Contraseña")} value={password} onChange={setPassword} autoComplete="current-password" />
        <Field label={tx("Código actual de tu app")}>
          <TextInput value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={8} />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button variant="danger" className="w-full" onClick={() => void disable()} loading={loading}>{tx("Desactivar")}</Button>
      </div>
    </Modal>
  );
}
