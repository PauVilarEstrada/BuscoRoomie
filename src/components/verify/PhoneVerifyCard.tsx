import { tx } from "../../lib/tx";
import { useState } from "react";
import { BadgeCheck, Phone } from "lucide-react";
import Button from "../ui/Button";
import { TextInput } from "../ui/forms";
import { requestPhoneCode, verifyPhoneCode } from "../../services/verificationService";
import { isValidFormat } from "../../lib/verificationCode";
import { useProfileStore } from "../../stores/profileStore";

const cardClass =
  "rounded-2xl border border-line bg-surface p-5";

/** Tarjeta de verificación de teléfono por SMS (código 5 números + 1 letra, 15 min). */
export default function PhoneVerifyCard() {
  const { profile, refresh } = useProfileStore();
  const [step, setStep] = useState<"idle" | "sent">("idle");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (profile?.phone_verified) {
    return (
      <section className={`${cardClass} flex items-center gap-3`}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-500 dark:bg-sky-500/10">
          <BadgeCheck size={22} fill="currentColor" fillOpacity={0.2} />
        </span>
        <div>
          <h2 className="text-sm font-semibold">{tx("Teléfono verificado ✓")}</h2>
          <p className="text-sm text-muted">{tx("Tu perfil muestra la insignia de verificado.")}</p>
        </div>
      </section>
    );
  }

  async function send() {
    setBusy(true); setMsg(null);
    try {
      await requestPhoneCode();
      setStep("sent");
      setMsg(tx("Te hemos enviado un código por SMS. Caduca en 15 minutos."));
    } catch {
      setMsg(tx("No se pudo enviar. ¿Has añadido tu teléfono y configurado el envío de SMS?"));
    } finally { setBusy(false); }
  }

  async function verify() {
    if (!isValidFormat(code)) { setMsg(tx("El código son 6 caracteres: 5 números y 1 letra.")); return; }
    setBusy(true); setMsg(null);
    try {
      const ok = await verifyPhoneCode(code);
      if (ok) { await refresh(); }
      else setMsg(tx("Código incorrecto o caducado."));
    } finally { setBusy(false); }
  }

  return (
    <section className={cardClass}>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
          <Phone size={22} />
        </span>
        <div>
          <h2 className="text-sm font-semibold">{tx("Verifica tu teléfono")}</h2>
          <p className="text-sm text-muted">
            {tx("Consigue la insignia de perfil verificado y genera más confianza.")}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2">
        {step === "sent" && (
          <TextInput
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={6}
            placeholder={tx("Código (ej. 4K7 2 9 1)")}
            className="tracking-[0.3em] uppercase"
          />
        )}
        {msg && <p className="text-xs text-muted">{msg}</p>}
        {step === "idle" ? (
          <Button variant="secondary" disabled={busy} onClick={send}>
            {busy ? tx("Enviando…") : tx("Enviarme un código por SMS")}
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button className="flex-1" disabled={busy} onClick={verify}>{tx("Verificar")}</Button>
            <Button variant="ghost" disabled={busy} onClick={send}>{tx("Reenviar")}</Button>
          </div>
        )}
      </div>
    </section>
  );
}
