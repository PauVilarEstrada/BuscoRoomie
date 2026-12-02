import { tx } from "../../lib/tx";
import { useState } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, Share2 } from "lucide-react";
import Button from "../../components/ui/Button";
import { updateProfileFields } from "../../services/profileService";
import { useProfileStore } from "../../stores/profileStore";

/** Quiz "¿qué tipo de roomie eres?" — resultado divertido y compartible. */
const QUESTIONS = [
  { q: tx("Un sábado por la noche en casa…"), a: [["fiesta", tx("Monto plan o invito a gente")], ["chill", tx("Peli y manta")], ["fuera", tx("Casi nunca estoy en casa")]] },
  { q: tx("Los platos sucios…"), a: [["orden", tx("Se friegan al momento")], ["chill", tx("Antes de dormir")], ["caos", tx("Cuando se acumulan")]] },
  { q: tx("Tu superpoder conviviendo…"), a: [["orden", tx("Mantener todo impecable")], ["fiesta", tx("Buen rollo y planes")], ["chill", tx("Cero dramas, todo fluye")]] },
  { q: tx("El baño compartido…"), a: [["orden", tx("Con sus normas claras")], ["chill", tx("Nos organizamos sobre la marcha")], ["caos", tx("Es lo que hay")]] },
];

const TYPES: Record<string, { title: string; desc: string; emoji: string }> = {
  orden: { title: "El/la Organizado/a", desc: tx("Tu piso siempre está para recibir visitas. Convives genial con gente ordenada."), emoji: "🧼" },
  fiesta: { title: tx("El/la Alma de la casa"), desc: tx("Contigo nunca falta plan ni buen ambiente. Ideal para pisos sociables."), emoji: "🎉" },
  chill: { title: "El/la Relajado/a", desc: tx("Cero dramas, todo fluye. El roomie que todos quieren tener."), emoji: "🧘" },
  caos: { title: "El/la Espontáneo/a", desc: tx("Vives el momento. Encajas con gente flexible y sin manías."), emoji: "🌀" },
};

export default function RoomieQuiz() {
  const { profile, refresh } = useProfileStore();
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [result, setResult] = useState<string | null>(profile?.roomie_type ?? null);

  function finish() {
    const counts: Record<string, number> = {};
    Object.values(answers).forEach((k) => (counts[k] = (counts[k] ?? 0) + 1));
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "chill";
    setResult(top);
    void updateProfileFields({ roomie_type: TYPES[top].title }).then(refresh);
  }

  async function share() {
    const url = profile ? `${window.location.origin}/s/${profile.id}` : window.location.origin;
    const text = result ? tx("Soy \"{{v0}}\" {{v1}} en Convivo. ¿Y tú?", { v0: TYPES[result].title, v1: TYPES[result].emoji }) : tx("Descubre tu tipo de roomie en Convivo");
    if (navigator.share) void navigator.share({ title: tx("Mi tipo de roomie"), text, url });
    else await navigator.clipboard.writeText(`${text} ${url}`).catch(() => {});
  }

  const done = Object.keys(answers).length === QUESTIONS.length;

  return (
    <div className="flex flex-col gap-4">
      <Link to="/app/settings?tab=actividad" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={16} /> {tx("Configuración")}
      </Link>
      <h1 className="flex items-center gap-2 text-2xl font-bold"><Sparkles size={22} className="text-brand-500 dark:text-brand-300" /> {tx("¿Qué tipo de roomie eres?")}</h1>

      {result ? (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          className="rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 p-8 text-center text-white">
          <div className="text-6xl">{TYPES[result].emoji}</div>
          <h2 className="mt-3 text-2xl font-extrabold">{TYPES[result].title}</h2>
          <p className="mt-2 text-white/90">{TYPES[result].desc}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Button className="!bg-surface !text-brand-600 dark:text-brand-300 hover:!bg-white/90" onClick={share}><Share2 size={16} /> {tx("Compartir")}</Button>
            <Button variant="secondary" className="!bg-white/15 !text-white" onClick={() => { setResult(null); setAnswers({}); }}>{tx("Repetir")}</Button>
          </div>
          <p className="mt-3 text-xs text-white/70">{tx("Se ha añadido a tu perfil para que otros vean tu rollo.")}</p>
        </motion.div>
      ) : (
        <>
          {QUESTIONS.map((qq, i) => (
            <div key={i} className="rounded-2xl border border-line bg-surface p-4">
              <p className="mb-3 font-semibold">{i + 1}. {qq.q}</p>
              <div className="flex flex-col gap-2">
                {qq.a.map(([key, label]) => (
                  <button key={key} onClick={() => setAnswers((a) => ({ ...a, [i]: key }))}
                    className={`rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition ${
                      answers[i] === key ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400" : "border-line"
                    }`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <Button disabled={!done} onClick={finish}>{tx("Ver mi resultado")}</Button>
        </>
      )}
    </div>
  );
}
