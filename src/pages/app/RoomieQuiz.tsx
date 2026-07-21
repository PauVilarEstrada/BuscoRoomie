import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, Share2 } from "lucide-react";
import Button from "../../components/ui/Button";
import { updateProfileFields } from "../../services/profileService";
import { useProfileStore } from "../../stores/profileStore";

/** Quiz "¿qué tipo de roomie eres?" — resultado divertido y compartible. */
const QUESTIONS = [
  { q: "Un sábado por la noche en casa…", a: [["fiesta", "Monto plan o invito a gente"], ["chill", "Peli y manta"], ["fuera", "Casi nunca estoy en casa"]] },
  { q: "Los platos sucios…", a: [["orden", "Se friegan al momento"], ["chill", "Antes de dormir"], ["caos", "Cuando se acumulan"]] },
  { q: "Tu superpoder conviviendo…", a: [["orden", "Mantener todo impecable"], ["fiesta", "Buen rollo y planes"], ["chill", "Cero dramas, todo fluye"]] },
  { q: "El baño compartido…", a: [["orden", "Con sus normas claras"], ["chill", "Nos organizamos sobre la marcha"], ["caos", "Es lo que hay"]] },
];

const TYPES: Record<string, { title: string; desc: string; emoji: string }> = {
  orden: { title: "El/la Organizado/a", desc: "Tu piso siempre está para recibir visitas. Convives genial con gente ordenada.", emoji: "🧼" },
  fiesta: { title: "El/la Alma de la casa", desc: "Contigo nunca falta plan ni buen ambiente. Ideal para pisos sociables.", emoji: "🎉" },
  chill: { title: "El/la Relajado/a", desc: "Cero dramas, todo fluye. El roomie que todos quieren tener.", emoji: "🧘" },
  caos: { title: "El/la Espontáneo/a", desc: "Vives el momento. Encajas con gente flexible y sin manías.", emoji: "🌀" },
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
    const url = profile ? `${window.location.origin}/u/${profile.id}` : window.location.origin;
    const text = result ? `Soy "${TYPES[result].title}" ${TYPES[result].emoji} en BuscoRoomie. ¿Y tú?` : "Descubre tu tipo de roomie en BuscoRoomie";
    if (navigator.share) void navigator.share({ title: "Mi tipo de roomie", text, url });
    else await navigator.clipboard.writeText(`${text} ${url}`).catch(() => {});
  }

  const done = Object.keys(answers).length === QUESTIONS.length;

  return (
    <div className="flex flex-col gap-4">
      <Link to="/app/settings" className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <ArrowLeft size={16} /> Configuración
      </Link>
      <h1 className="flex items-center gap-2 text-2xl font-bold"><Sparkles size={22} className="text-brand-500" /> ¿Qué tipo de roomie eres?</h1>

      {result ? (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          className="rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 p-8 text-center text-white">
          <div className="text-6xl">{TYPES[result].emoji}</div>
          <h2 className="mt-3 text-2xl font-extrabold">{TYPES[result].title}</h2>
          <p className="mt-2 text-white/90">{TYPES[result].desc}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Button className="!bg-white !text-brand-600 hover:!bg-white/90" onClick={share}><Share2 size={16} /> Compartir</Button>
            <Button variant="secondary" className="!bg-white/15 !text-white" onClick={() => { setResult(null); setAnswers({}); }}>Repetir</Button>
          </div>
          <p className="mt-3 text-xs text-white/70">Se ha añadido a tu perfil para que otros vean tu rollo.</p>
        </motion.div>
      ) : (
        <>
          {QUESTIONS.map((qq, i) => (
            <div key={i} className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="mb-3 font-semibold">{i + 1}. {qq.q}</p>
              <div className="flex flex-col gap-2">
                {qq.a.map(([key, label]) => (
                  <button key={key} onClick={() => setAnswers((a) => ({ ...a, [i]: key }))}
                    className={`rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition ${
                      answers[i] === key ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400" : "border-zinc-200 dark:border-zinc-700"
                    }`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <Button disabled={!done} onClick={finish}>Ver mi resultado</Button>
        </>
      )}
    </div>
  );
}
