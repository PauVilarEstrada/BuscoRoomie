import { tx } from "../../lib/tx";
import { useEffect, useRef, useState } from "react";
import { Play, Pause } from "lucide-react";

/** Reproductor de una nota de voz recibida/enviada en el chat. */
export default function VoicePlayer({ url, secs, mine }: { url: string; secs?: number | null; mine?: boolean }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const [dur, setDur] = useState(secs ?? 0);

  useEffect(() => {
    const a = new Audio(url);
    audioRef.current = a;
    const onTime = () => setProgress(a.duration ? a.currentTime / a.duration : 0);
    const onMeta = () => { if (a.duration && isFinite(a.duration)) setDur(a.duration); };
    const onEnd = () => { setPlaying(false); setProgress(0); };
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("ended", onEnd);
    return () => {
      a.pause();
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("ended", onEnd);
    };
  }, [url]);

  function toggle() {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { a.pause(); setPlaying(false); }
    else { void a.play(); setPlaying(true); }
  }

  const mm = Math.floor((dur || 0) / 60);
  const ss = Math.floor((dur || 0) % 60).toString().padStart(2, "0");

  // 22 barras estáticas para simular la onda
  const bars = Array.from({ length: 22 });
  const activeBars = Math.round(progress * bars.length);

  return (
    <div className="flex items-center gap-2.5 py-1">
      <button onClick={toggle} aria-label={playing ? tx("Pausar") : tx("Reproducir")}
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${mine ? "bg-white/25 text-white" : "bg-brand-500 text-white"}`}>
        {playing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
      </button>
      <div className="flex items-center gap-[2px]">
        {bars.map((_, i) => (
          <span key={i}
            className={`w-[3px] rounded-full ${i < activeBars ? (mine ? "bg-white" : "bg-brand-500") : (mine ? "bg-white/40" : "bg-zinc-300 dark:bg-zinc-600")}`}
            style={{ height: `${6 + ((i * 7) % 16)}px` }} />
        ))}
      </div>
      <span className={`shrink-0 text-[11px] tabular-nums ${mine ? "text-white/80" : "text-subtle"}`}>
        {mm}:{ss}
      </span>
    </div>
  );
}
