import { useEffect, useState } from "react";
import { Heart, Gift, Copy, Check, HeartOff } from "lucide-react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import { inputClass } from "../ui/forms";
import {
  getReferralCode, getPartner, createCoupleInvite, breakCouple, type Partner,
} from "../../services/socialService";

const cardClass = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";

/** Tarjetas de Configuración: programa de referidos + modo pareja. */
export default function SocialCards() {
  const [refCode, setRefCode] = useState("");
  const [partner, setPartner] = useState<Partner | null>(null);
  const [pairOpen, setPairOpen] = useState(false);
  const [pairUrl, setPairUrl] = useState("");
  const [copied, setCopied] = useState<"ref" | "pair" | null>(null);

  useEffect(() => {
    getReferralCode().then(setRefCode).catch(() => {});
    getPartner().then(setPartner).catch(() => {});
  }, []);

  const refLink = refCode ? `${window.location.origin}/auth/register?ref=${refCode}` : "";

  async function copy(text: string, which: "ref" | "pair") {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(which);
    setTimeout(() => setCopied(null), 1500);
  }

  async function openPair() {
    setPairOpen(true);
    if (!pairUrl) { try { setPairUrl(await createCoupleInvite()); } catch { /* ya emparejado */ } }
  }

  async function unpair() {
    await breakCouple().catch(() => {});
    setPartner(null);
  }

  return (
    <>
      {/* Referidos */}
      <section className={cardClass}>
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-500 dark:bg-amber-500/10">
            <Gift size={22} />
          </span>
          <div className="flex-1">
            <h2 className="text-sm font-semibold">Invita y gana</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">Comparte tu enlace: cuantos más roomies traigas, más ventajas.</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <input readOnly value={refLink || "…"} onFocus={(e) => e.target.select()} className={inputClass} />
          <button onClick={() => copy(refLink, "ref")} disabled={!refLink} aria-label="Copiar"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-50">
            {copied === "ref" ? <Check size={18} /> : <Copy size={18} />}
          </button>
        </div>
      </section>

      {/* Modo pareja */}
      <section className={cardClass}>
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/10">
            <Heart size={22} fill="currentColor" />
          </span>
          <div className="flex-1">
            <h2 className="text-sm font-semibold">Modo pareja</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {partner
                ? <>Emparejado con <strong>{partner.partner_name}</strong>. Aparecéis juntos y compartís chats y anuncios.</>
                : "Buscáis piso los dos juntos. Cada uno mantiene su perfil, pero aparecéis como pareja."}
            </p>
          </div>
        </div>
        {partner ? (
          <Button variant="secondary" className="mt-3 !text-red-500" onClick={unpair}>
            <HeartOff size={16} /> Deshacer pareja
          </Button>
        ) : (
          <Button variant="secondary" className="mt-3" onClick={openPair}>Activar modo pareja</Button>
        )}
      </section>

      {/* Modal invitación de pareja */}
      <Modal open={pairOpen} onClose={() => setPairOpen(false)}>
        <h2 className="text-lg font-bold">Invita a tu pareja</h2>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Comparte este enlace con la persona con quien buscas piso. Cuando lo acepte, quedaréis
          emparejados (caduca en 7 días).
        </p>
        <div className="mt-4 flex gap-2">
          <input readOnly value={pairUrl || "Generando…"} onFocus={(e) => e.target.select()} className={inputClass} />
          <button onClick={() => copy(pairUrl, "pair")} disabled={!pairUrl} aria-label="Copiar"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-50">
            {copied === "pair" ? <Check size={18} /> : <Copy size={18} />}
          </button>
        </div>
        <Button className="mt-5 w-full" onClick={() => setPairOpen(false)}>Listo</Button>
      </Modal>
    </>
  );
}
