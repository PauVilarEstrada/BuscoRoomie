import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Heart, Star, Lock, Crown } from "lucide-react";
import Button from "../../components/ui/Button";
import { whoLikedMe, type WhoLikedResult } from "../../services/usageService";
import { avatarUrl } from "../../lib/avatar";
import { ageFrom } from "../../types/db";

export default function WhoLikedYou() {
  const navigate = useNavigate();
  const [data, setData] = useState<WhoLikedResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    whoLikedMe().then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const count = data?.count ?? 0;
  const isFree = (data?.plan ?? "free") === "free";

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Heart size={22} className="text-brand-500" fill="currentColor" /> Te han dado like
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {count === 0 ? "Todavía nadie, ¡sigue swipeando!" : `${count} persona${count !== 1 ? "s" : ""} quiere${count === 1 ? "" : "n"} conocerte`}
        </p>
      </div>

      {/* Free: contador + paywall */}
      {isFree && count > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl border border-brand-200 bg-gradient-to-br from-brand-500 to-brand-700 p-8 text-center text-white dark:border-brand-500/30"
        >
          <Lock size={32} className="mx-auto" />
          <p className="mt-3 text-2xl font-extrabold">{count} me gusta esperándote</p>
          <p className="mt-1 text-white/90">
            Descubre quién te ha dado like y devuélveselo al instante con Plus o Pro.
          </p>
          <Button className="mt-5 !bg-white !text-brand-600 hover:!bg-white/90" onClick={() => navigate("/pricing")}>
            <Crown size={16} /> Ver quién ha sido
          </Button>
        </motion.div>
      )}

      {/* Plus/Pro: rejilla de perfiles */}
      {!isFree && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {data?.profiles.map((p, i) => {
            const url = avatarUrl(p.photos);
            return (
              <motion.button
                key={p.id}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.03 }}
                onClick={() => navigate("/app/match")}
                className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-zinc-200 text-left dark:bg-zinc-800"
              >
                {url ? (
                  <img src={url} alt={p.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full place-items-center text-4xl">🏠</div>
                )}
                {p.is_super && (
                  <span className="absolute top-2 right-2 grid h-6 w-6 place-items-center rounded-full bg-sky-500 text-white">
                    <Star size={13} fill="currentColor" />
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2 pt-8">
                  <p className="text-sm font-bold text-white">{p.name}, {ageFrom(p.birth_date)}</p>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}
