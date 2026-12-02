import { tx } from "../../lib/tx";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Heart, MessageCircle, GitCompare } from "lucide-react";
import Button, { ButtonLink } from "../../components/ui/Button";
import ProfileCard from "../../components/match/ProfileCard";
import ListingCard from "../../components/match/ListingCard";
import { listFavorites, removeFavorite } from "../../services/favoritesService";
import { startDirectConversation, ChatLimitError } from "../../services/chatService";
import { useProfileStore } from "../../stores/profileStore";
import type { Profile } from "../../types/db";

export default function FavoritesPage() {
  const navigate = useNavigate();
  const me = useProfileStore((s) => s.profile);
  const [items, setItems] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listFavorites().then(setItems).finally(() => setLoading(false));
  }, []);

  async function unfav(id: string) {
    setItems((s) => s.filter((p) => p.id !== id));
    await removeFavorite(id).catch(() => {});
  }

  async function message(id: string) {
    try {
      const convId = await startDirectConversation(id);
      navigate(`/app/messages/${convId}`);
    } catch (e) {
      if (e instanceof ChatLimitError) navigate("/pricing");
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Heart size={22} className="text-brand-500 dark:text-brand-300" fill="currentColor" /> {tx("Mis likes")}
        </h1>
        {items.length >= 2 && (
          <ButtonLink to="/app/compare" variant="secondary"><GitCompare size={16} /> {tx("Comparar")}</ButtonLink>
        )}
      </div>
      {items.length > 0 && (
        <p className="-mt-2 text-sm text-muted">
          {tx("Todos los anuncios y perfiles a los que has dado like. Escribe a quien quieras con calma.")}
        </p>
      )}

      {items.length === 0 ? (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
          <Heart size={40} className="text-subtle" />
          <p className="text-sm text-muted">
            {tx("Da like con el corazón desde Explorar o el mapa y aquí tendrás todo lo que te gusta.")}
          </p>
        </div>
      ) : (
        items.map((p) => {
          const footer = (
            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => message(p.id)}>
                <MessageCircle size={16} /> {tx("Mensaje")}
              </Button>
              <Button variant="secondary" onClick={() => unfav(p.id)}>{tx("Quitar")}</Button>
            </div>
          );
          // Los anuncios (ofrezco habitación) se ven como ficha de anuncio;
          // las personas, como tarjeta de perfil.
          return p.role === "room_provider" ? (
            <ListingCard key={p.id} profile={p} me={me} footer={footer} />
          ) : (
            <ProfileCard key={p.id} profile={p} me={me} expandable footer={footer} />
          );
        })
      )}
    </div>
  );
}
