import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X, MessageCircle, Heart } from "lucide-react";
import ListingCard from "./ListingCard";
import ReportModal from "./ReportModal";
import Button from "../ui/Button";
import { supabase } from "../../lib/supabase";
import { startDirectConversation, ChatLimitError } from "../../services/chatService";
import { getFavoriteIds, addFavorite, removeFavorite } from "../../services/favoritesService";
import { useProfileStore } from "../../stores/profileStore";
import type { Profile } from "../../types/db";

const FULL_SELECT = "*, seeker_profiles(*), provider_profiles(*), group_profiles(*), photos(*)";

/**
 * Ficha completa de un anuncio en una ventana modal. Carga el perfil entero
 * por id (todas las fotos, todas las características) y ofrece abrir el chat.
 * Se usa desde el mapa; reutiliza la misma ListingCard que el Feed.
 */
export default function ListingDetailModal({
  profileId, onClose,
}: { profileId: string | null; onClose: () => void }) {
  const navigate = useNavigate();
  const me = useProfileStore((s) => s.profile);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [sending, setSending] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!profileId) { setProfile(null); return; }
    void getFavoriteIds().then((ids) => setSaved(ids.has(profileId)));
    setLoading(true);
    setMsg(null);
    void (async () => {
      const { data } = await supabase.from("profiles").select(FULL_SELECT).eq("id", profileId).maybeSingle();
      setProfile((data as Profile) ?? null);
      setLoading(false);
    })();
  }, [profileId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function message() {
    if (!profile) return;
    setSending(true);
    setMsg(null);
    try {
      const convId = await startDirectConversation(profile.id);
      navigate(`/app/messages/${convId}`);
    } catch (e) {
      setMsg(e instanceof ChatLimitError
        ? "Has alcanzado tu límite de chats de hoy. Mejora tu plan o vuelve mañana."
        : "No se pudo abrir el chat. Inténtalo de nuevo.");
    } finally {
      setSending(false);
    }
  }

  async function toggleSave() {
    if (!profile) return;
    const next = !saved;
    setSaved(next); // optimista
    try {
      if (next) await addFavorite(profile.id);
      else await removeFavorite(profile.id);
    } catch {
      setSaved(!next); // revertir si falla
    }
  }

  const open = profileId !== null;
  const isSelf = me?.id === profile?.id;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[1000] grid place-items-end bg-black/50 backdrop-blur-sm sm:place-items-center"
        >
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl sm:max-w-lg sm:rounded-3xl"
          >
            {/* Guardar (like) + Cerrar */}
            <div className="absolute top-3 right-3 z-20 flex gap-2">
              {!isSelf && profile && (
                <button onClick={toggleSave} aria-label={saved ? "Quitar de guardados" : "Guardar"}
                  className={`grid h-9 w-9 place-items-center rounded-full backdrop-blur transition ${
                    saved ? "bg-brand-500 text-white" : "bg-black/40 text-white hover:bg-black/60"
                  }`}>
                  <Heart size={17} fill={saved ? "currentColor" : "none"} />
                </button>
              )}
              <button onClick={onClose} aria-label="Cerrar"
                className="grid h-9 w-9 place-items-center rounded-full bg-black/40 text-white backdrop-blur hover:bg-black/60">
                <X size={18} />
              </button>
            </div>

            {loading && (
              <div className="grid h-64 place-items-center rounded-3xl bg-white dark:bg-zinc-900">
                <span className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
              </div>
            )}

            {!loading && profile && (
              <ListingCard
                profile={profile}
                me={me}
                onReport={isSelf ? undefined : () => setReporting(true)}
                footer={
                  isSelf ? (
                    <p className="text-center text-sm text-zinc-400">Este es tu anuncio</p>
                  ) : (
                    <div>
                      <Button className="w-full" disabled={sending} onClick={message}>
                        <span className="inline-flex items-center gap-2">
                          <MessageCircle size={16} /> {sending ? "Abriendo…" : "Enviar mensaje"}
                        </span>
                      </Button>
                      {msg && <p className="mt-2 text-center text-sm text-red-500">{msg}</p>}
                    </div>
                  )
                }
              />
            )}

            {!loading && !profile && (
              <div className="grid h-48 place-items-center rounded-3xl bg-white p-6 text-center text-sm text-zinc-400 dark:bg-zinc-900">
                No se pudo cargar el anuncio.
              </div>
            )}
          </motion.div>

          <ReportModal
            targetId={reporting && profile ? profile.id : null}
            onClose={() => setReporting(false)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
