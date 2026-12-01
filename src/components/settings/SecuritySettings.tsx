import { useCallback, useEffect, useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { CheckCircle2, KeyRound, Laptop, LogOut, MailWarning, ShieldCheck, Smartphone } from "lucide-react";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { Field, TextInput } from "../ui/forms";
import PasswordField from "../auth/PasswordField";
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

const QR_TYPE = 0; // tamaño automático
const QR_CELL = 5;
const QR_MARGIN = 2;
const TOTP_DIGITS = 6;

// Detecta móvil en el user-agent: "iPhone", "Android" sí; "Windows NT" no.
// https://regex101.com/?flavor=javascript&regex=iphone%7Candroid%7Cmobile&flags=i&testString=Mozilla%2F5.0%20(iPhone)%0AWindows%20NT
const MOBILE_UA = /iphone|android|mobile/i;
// Navegador principal del user-agent: "Firefox/120" → "Firefox"; "curl/8" no casa.
// https://regex101.com/?flavor=javascript&regex=(Edg%7CChrome%7CFirefox%7CSafari)%5C%2F&testString=Firefox%2F120%0Acurl%2F8
const BROWSER_UA = /(Edg|Chrome|Firefox|Safari)\//;

function describeAgent(ua: string | null): { label: string; mobile: boolean } {
  if (!ua) return { label: "Dispositivo desconocido", mobile: false };
  const browser = BROWSER_UA.exec(ua)?.[1]?.replace("Edg", "Edge") ?? "Navegador";
  return { label: `${browser} · ${MOBILE_UA.test(ua) ? "móvil" : "ordenador"}`, mobile: MOBILE_UA.test(ua) };
}

const errorText = (err: unknown) => (err instanceof ApiError ? err.message : "Algo ha fallado. Inténtalo de nuevo.");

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
    setNotice("Se ha cerrado la sesión en el resto de dispositivos.");
  }

  async function resend() {
    const mailEnabled = await resendEmailVerification().catch(() => false);
    setNotice(mailEnabled ? "Te hemos enviado el enlace de confirmación." : "El envío de correos aún no está activo.");
  }

  if (!user) return null;

  return (
    <section className="card p-5">
      <h2 className="mb-4 flex items-center gap-2 font-semibold"><ShieldCheck size={18} className="text-brand-600" /> Seguridad</h2>

      <div className="divide-y divide-line">
        <Row
          icon={<MailWarning size={18} />}
          title={user.email}
          subtitle={user.emailConfirmed ? "Email confirmado" : "Email sin confirmar"}
          action={user.emailConfirmed ? <CheckCircle2 className="text-emerald-500" size={20} /> : <Button size="sm" variant="outline" onClick={() => void resend()}>Reenviar</Button>}
        />
        <Row
          icon={<KeyRound size={18} />}
          title="Contraseña"
          subtitle="Cámbiala si crees que alguien la conoce"
          action={<Button size="sm" variant="outline" onClick={() => setPwdOpen(true)}>Cambiar</Button>}
        />
        <Row
          icon={<Smartphone size={18} />}
          title="Verificación en dos pasos"
          subtitle={user.mfaEnabled ? "Activada con app de autenticación" : "Añade un código de tu móvil al iniciar sesión"}
          action={user.mfaEnabled
            ? <Button size="sm" variant="ghost" onClick={() => setDisableOpen(true)}>Desactivar</Button>
            : <Button size="sm" onClick={() => setMfaOpen(true)}>Activar</Button>}
        />
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-muted">Sesiones abiertas</h3>
          {sessions.length > 1 && <button onClick={() => void revokeOthers()} className="text-sm font-medium text-red-600 hover:underline">Cerrar las demás</button>}
        </div>
        <ul className="space-y-2">
          {sessions.map((s) => {
            const agent = describeAgent(s.user_agent);
            return (
              <li key={s.id} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
                {agent.mobile ? <Smartphone size={18} className="text-muted" /> : <Laptop size={18} className="text-muted" />}
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium">{agent.label} {s.current && <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">Esta sesión</span>}</span>
                  <span className="block text-xs text-subtle">Última actividad: {new Date(s.last_seen_at).toLocaleString()}</span>
                </span>
                {!s.current && (
                  <button onClick={() => void revoke(s.id)} aria-label="Cerrar sesión en este dispositivo" className="grid h-8 w-8 place-items-center rounded-full text-subtle hover:bg-surface hover:text-red-600"><LogOut size={16} /></button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {notice && <p className="mt-4 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700 dark:bg-brand-500/10 dark:text-brand-200">{notice}</p>}

      <ChangePasswordModal open={pwdOpen} onClose={() => setPwdOpen(false)} onDone={() => { setPwdOpen(false); setNotice("Contraseña actualizada. Hemos cerrado el resto de sesiones."); void loadSessions(); }} />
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
    <Modal open={open} onClose={onClose} title="Cambiar contraseña">
      <div className="space-y-4">
        <PasswordField label="Contraseña actual" value={current} onChange={setCurrent} autoComplete="current-password" />
        <PasswordField label="Contraseña nueva" value={next} onChange={setNext} autoComplete="new-password" showStrength />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button className="w-full" onClick={() => void save()} loading={loading} disabled={!current || !next}>Guardar</Button>
      </div>
    </Modal>
  );
}

function EnableMfaModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCodes(null);
    setCode("");
    setError(null);
    void (async () => {
      try {
        setSetup(await api.post<{ secret: string; uri: string }>("/auth/mfa/setup"));
      } catch (err) {
        setError(errorText(err));
      }
    })();
  }, [open]);

  // QR generado en el navegador como imagen (sin servicios externos ni HTML inyectado).
  const qrImage = useMemo(() => {
    if (!setup) return "";
    const qr = qrcode(QR_TYPE, "M");
    qr.addData(setup.uri);
    qr.make();
    return qr.createDataURL(QR_CELL, QR_MARGIN);
  }, [setup]);

  async function enable() {
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<{ recoveryCodes: string[] }>("/auth/mfa/enable", { code });
      setCodes(res.recoveryCodes);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Verificación en dos pasos">
      {codes ? (
        <div className="space-y-4">
          <p className="text-sm text-muted">¡Activada! Guarda estos códigos de recuperación en un lugar seguro. Cada uno sirve una vez si pierdes el móvil.</p>
          <ul className="grid grid-cols-2 gap-2 rounded-xl bg-surface-2 p-3 font-mono text-sm">
            {codes.map((c) => <li key={c}>{c}</li>)}
          </ul>
          <Button variant="outline" className="w-full" onClick={() => void navigator.clipboard?.writeText(codes.join("\n"))}>Copiar códigos</Button>
          <Button className="w-full" onClick={onClose}>He guardado los códigos</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Abre tu app de autenticación (Google Authenticator, Microsoft Authenticator, 1Password…).</li>
            <li>Escanea el código QR o introduce la clave manualmente.</li>
            <li>Escribe el código de 6 dígitos que aparece.</li>
          </ol>
          {setup && (
            <>
              <img src={qrImage} alt="Código QR para tu app de autenticación" className="mx-auto w-48 rounded-2xl bg-white p-2 [image-rendering:pixelated]" />
              <p className="break-all rounded-xl bg-surface-2 px-3 py-2 text-center font-mono text-xs">{setup.secret}</p>
            </>
          )}
          <Field label="Código de verificación">
            <TextInput value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={8} className="text-center font-mono tracking-[0.4em]" />
          </Field>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button className="w-full" onClick={() => void enable()} loading={loading} disabled={!setup || code.length < TOTP_DIGITS}>Activar</Button>
        </div>
      )}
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
    <Modal open={open} onClose={onClose} title="Desactivar verificación en dos pasos">
      <div className="space-y-4">
        <PasswordField label="Contraseña" value={password} onChange={setPassword} autoComplete="current-password" />
        <Field label="Código actual de tu app">
          <TextInput value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" maxLength={8} />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button variant="danger" className="w-full" onClick={() => void disable()} loading={loading}>Desactivar</Button>
      </div>
    </Modal>
  );
}
