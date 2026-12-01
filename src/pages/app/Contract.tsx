import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { CheckSquare, FileSignature, Printer, Square } from "lucide-react";
import Button from "../../components/ui/Button";
import PageHeader from "../../components/ui/PageHeader";
import { Field, TextInput, inputClass } from "../../components/ui/forms";
import { getConversation } from "../../services/chatService";
import { fetchProfile } from "../../services/profileService";
import { useProfileStore } from "../../stores/profileStore";
import { one } from "../../types/db";

interface ContractData {
  landlord: string;
  landlordId: string;
  tenant: string;
  tenantId: string;
  address: string;
  room: string;
  rent: string;
  deposit: string;
  bills: string;
  start: string;
  months: string;
  paymentDay: string;
  rules: string;
}

const EMPTY: ContractData = {
  landlord: "", landlordId: "", tenant: "", tenantId: "", address: "", room: "", rent: "", deposit: "",
  bills: "Incluidos agua, luz, gas e internet", start: "", months: "12", paymentDay: "5", rules: "",
};

const CHECKLIST = [
  { id: "keys", text: "Entrega de llaves (portal, piso y habitación) y número de copias" },
  { id: "meters", text: "Lectura de contadores de luz, agua y gas con foto y fecha" },
  { id: "inventory", text: "Inventario de muebles y electrodomésticos de la habitación y zonas comunes" },
  { id: "photos", text: "Fotos fechadas del estado de paredes, suelo, ventanas y colchón" },
  { id: "deposit", text: "Justificante de pago de la fianza y del primer mes" },
  { id: "wifi", text: "Clave del wifi y cómo se reparten gastos e internet" },
  { id: "cleaning", text: "Turnos de limpieza y normas de la casa por escrito" },
  { id: "registration", text: "Acuerdo sobre empadronamiento" },
  { id: "contacts", text: "Teléfonos de propietario, administrador y averías" },
  { id: "insurance", text: "Seguro del hogar: qué cubre y si incluye tus pertenencias" },
];

const STORAGE_PREFIX = "cv-contract-";

/**
 * Modelo orientativo de contrato de alquiler de habitación y checklist de
 * entrada. Se rellena con los datos del anuncio y se imprime o guarda en PDF
 * desde el navegador. No sustituye el asesoramiento profesional.
 */
export default function Contract() {
  const [params] = useSearchParams();
  const matchId = params.get("match");
  const me = useProfileStore((s) => s.profile);
  const key = `${STORAGE_PREFIX}${matchId ?? "general"}`;
  const [data, setData] = useState<ContractData>(EMPTY);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  // Recupera el borrador guardado en este dispositivo
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved) as { data: ContractData; checked: Record<string, boolean> };
        setData(parsed.data);
        setChecked(parsed.checked);
      }
    } catch {
      /* sin almacenamiento: se empieza en blanco */
    }
  }, [key]);

  // Rellena con los datos de la conversación (anunciante, dirección, precio)
  useEffect(() => {
    if (!matchId || !me) return;
    void (async () => {
      const conv = await getConversation(matchId);
      if (!conv) return;
      const other = await fetchProfile(conv.other.id).catch(() => null);
      const provider = one(other?.provider_profiles) ?? one(me.provider_profiles);
      const meIsProvider = me.role === "room_provider";
      setData((d) => ({
        ...d,
        landlord: d.landlord || (meIsProvider ? me.name : other?.name ?? ""),
        tenant: d.tenant || (meIsProvider ? other?.name ?? "" : me.name),
        address: d.address || provider?.flat_location || "",
        rent: d.rent || (provider?.price ? String(provider.price) : ""),
        deposit: d.deposit || (provider?.price && provider.deposit_months ? String(provider.price * provider.deposit_months) : ""),
      }));
    })();
  }, [matchId, me]);

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ data, checked }));
    } catch {
      /* sin almacenamiento */
    }
  }, [key, data, checked]);

  const set = (k: keyof ContractData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setData((d) => ({ ...d, [k]: e.target.value }));
  const done = useMemo(() => CHECKLIST.filter((c) => checked[c.id]).length, [checked]);
  const blank = (v: string) => v || "____________";

  return (
    <div>
      <div className="print:hidden">
        <PageHeader
          title="Contrato y entrada al piso"
          subtitle="Modelo orientativo de contrato de habitación y lista de comprobación para el día de la entrada."
          back={matchId ? `/app/messages/${matchId}` : "/app/settings?tab=actividad"}
          backLabel={matchId ? "Volver al chat" : "Perfil"}
          actions={<Button onClick={() => window.print()}><Printer size={16} /> Imprimir o PDF</Button>}
        />

        <section className="card grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Arrendador/a (nombre completo)"><TextInput value={data.landlord} onChange={set("landlord")} /></Field>
          <Field label="DNI/NIE del arrendador/a"><TextInput value={data.landlordId} onChange={set("landlordId")} /></Field>
          <Field label="Inquilino/a (nombre completo)"><TextInput value={data.tenant} onChange={set("tenant")} /></Field>
          <Field label="DNI/NIE/Pasaporte del inquilino/a"><TextInput value={data.tenantId} onChange={set("tenantId")} /></Field>
          <Field label="Dirección de la vivienda"><TextInput value={data.address} onChange={set("address")} /></Field>
          <Field label="Habitación (descripción)"><TextInput value={data.room} onChange={set("room")} placeholder="Ej. habitación exterior con baño" /></Field>
          <Field label="Renta mensual (€)"><TextInput inputMode="numeric" value={data.rent} onChange={set("rent")} /></Field>
          <Field label="Fianza (€)"><TextInput inputMode="numeric" value={data.deposit} onChange={set("deposit")} /></Field>
          <Field label="Fecha de inicio"><TextInput type="date" value={data.start} onChange={set("start")} /></Field>
          <Field label="Duración (meses)"><TextInput inputMode="numeric" value={data.months} onChange={set("months")} /></Field>
          <Field label="Día de pago de cada mes"><TextInput inputMode="numeric" value={data.paymentDay} onChange={set("paymentDay")} /></Field>
          <Field label="Gastos"><TextInput value={data.bills} onChange={set("bills")} /></Field>
          <div className="sm:col-span-2">
            <Field label="Normas de convivencia acordadas">
              <textarea value={data.rules} onChange={set("rules")} rows={3} className={`${inputClass} h-auto py-2.5`} placeholder="Limpieza por turnos, visitas, silencio por la noche…" />
            </Field>
          </div>
        </section>

        <section className="card mt-4 p-5">
          <h2 className="mb-1 flex items-center gap-2 font-semibold"><CheckSquare size={18} className="text-brand-600 dark:text-brand-300" /> Checklist de entrada ({done}/{CHECKLIST.length})</h2>
          <p className="mb-3 text-sm text-muted">Repasadlo juntos el día de la entrada. Se guarda en este dispositivo.</p>
          <ul className="space-y-1">
            {CHECKLIST.map((c) => (
              <li key={c.id}>
                <button onClick={() => setChecked((x) => ({ ...x, [c.id]: !x[c.id] }))} className="flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left text-sm hover:bg-surface-2">
                  {checked[c.id] ? <CheckSquare size={18} className="mt-0.5 shrink-0 text-emerald-600" /> : <Square size={18} className="mt-0.5 shrink-0 text-subtle" />}
                  <span className={checked[c.id] ? "text-muted line-through" : ""}>{c.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-4 text-xs text-subtle">
          Este documento es un modelo orientativo y no constituye asesoramiento jurídico. Revisad las condiciones antes de firmar y, si tenéis dudas, consultad con un profesional o con la oficina de vivienda de vuestro ayuntamiento.
        </p>
      </div>

      {/* Versión imprimible */}
      <article className="hidden font-serif text-[12pt] leading-relaxed text-black print:block">
        <h1 className="mb-6 text-center text-xl font-bold"><FileSignature className="mr-2 inline" size={20} />Contrato de alquiler de habitación</h1>
        <p>En {blank(data.address.split(",").pop()?.trim() ?? "")}, a {new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}.</p>
        <h2 className="mt-4 font-bold">Reunidos</h2>
        <p>De una parte, {blank(data.landlord)}, con documento {blank(data.landlordId)}, en adelante <b>el/la arrendador/a</b>.</p>
        <p>De otra parte, {blank(data.tenant)}, con documento {blank(data.tenantId)}, en adelante <b>el/la inquilino/a</b>.</p>
        <h2 className="mt-4 font-bold">Acuerdan</h2>
        <ol className="list-decimal space-y-2 pl-6">
          <li><b>Objeto.</b> El arrendamiento de la habitación {blank(data.room)} de la vivienda situada en {blank(data.address)}, con uso compartido de las zonas comunes.</li>
          <li><b>Duración.</b> {blank(data.months)} meses desde el {data.start ? new Date(data.start).toLocaleDateString("es-ES") : "____________"}.</li>
          <li><b>Renta.</b> {blank(data.rent)} € al mes, pagaderos antes del día {blank(data.paymentDay)} de cada mes.</li>
          <li><b>Gastos.</b> {blank(data.bills)}.</li>
          <li><b>Fianza.</b> {blank(data.deposit)} €, que se devolverá al finalizar el contrato una vez comprobado el estado de la habitación.</li>
          <li><b>Convivencia.</b> {data.rules || "Las partes se comprometen a respetar el descanso y el orden de las zonas comunes."}</li>
          <li><b>Estado.</b> Se adjunta como anexo el inventario y las fotos del estado de la habitación a la entrada.</li>
        </ol>
        <div className="mt-16 grid grid-cols-2 gap-12 text-center">
          <p className="border-t border-black pt-2">El/La arrendador/a</p>
          <p className="border-t border-black pt-2">El/La inquilino/a</p>
        </div>
        <h2 className="mt-10 font-bold">Anexo · Checklist de entrada</h2>
        <ul className="mt-2 space-y-1">
          {CHECKLIST.map((c) => <li key={c.id}>{checked[c.id] ? "☑" : "☐"} {c.text}</li>)}
        </ul>
        <p className="mt-8 text-[9pt]">Modelo orientativo generado con Convivo. No constituye asesoramiento jurídico.</p>
      </article>
    </div>
  );
}
