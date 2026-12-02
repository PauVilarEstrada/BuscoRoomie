import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Sparkles, MessageCircle } from "lucide-react";
import ProfileCard from "../../components/match/ProfileCard";
import Button from "../../components/ui/Button";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { fetchCandidates, type ScoredCandidate } from "../../services/matchService";
import { startDirectConversation } from "../../services/chatService";
import { useProfileStore } from "../../stores/profileStore";

/** Top Picks: la selección diaria del algoritmo (los perfiles con mejor score). */
export default function TopPicks() {
  const navigate = useNavigate();
  const profile = useProfileStore((s) => s.profile);
  const [items, setItems] = useState<ScoredCandidate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    fetchCandidates(profile).then((all) => setItems(all.slice(0, 6))).finally(() => setLoading(false));
  }, [profile]);

  async function message(id: string) {
    try { navigate(`/app/messages/${await startDirectConversation(id)}`); } catch { /* límite */ }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Sparkles size={22} className="text-brand-500 dark:text-brand-300" /> {tx("Top Picks de hoy")}
        </h1>
        <p className="text-sm text-muted">
          {tx("Los perfiles más compatibles contigo según el algoritmo. Se renuevan cada día.")}
        </p>
      </div>
      {loading ? (
        <><CardSkeleton /><CardSkeleton /></>
      ) : items.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted">{tx("Vuelve mañana para tu nueva selección.")}</p>
      ) : (
        items.map((c) => (
          <ProfileCard key={c.profile.id} profile={c.profile} me={profile}
            footer={<Button className="w-full" onClick={() => message(c.profile.id)}><MessageCircle size={16} /> {tx("Enviar mensaje")}</Button>} />
        ))
      )}
    </div>
  );
}
