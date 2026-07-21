import { supabase } from "../lib/supabase";
import type { Photo } from "../types/db";

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer_name: string;
  reviewer_photos: Photo[];
}

export async function getReviews(userId: string): Promise<Review[]> {
  const { data } = await supabase.rpc("get_reviews", { p_user: userId });
  return (data as Review[]) ?? [];
}

/**
 * ¿Puedo reseñar a esta persona? Solo si hay match o conversación previa
 * (mismo criterio que para bloquear). Denunciar sí está siempre disponible.
 */
export async function canReview(targetId: string): Promise<boolean> {
  const { data } = await supabase.rpc("can_review", { target: targetId });
  return Boolean(data);
}

/** Deja o actualiza una reseña (máx. 150 caracteres, 1-5 estrellas). */
export async function submitReview(reviewedId: string, rating: number, comment: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("No hay sesión");
  const { error } = await supabase.from("reviews").upsert(
    { reviewer_id: auth.user.id, reviewed_id: reviewedId, rating, comment: comment.slice(0, 150) || null },
    { onConflict: "reviewer_id,reviewed_id" }
  );
  if (error) throw error;
}

export interface PublicProfile {
  id: string;
  name: string;
  birth_date: string;
  location: string;
  bio: string;
  role: string | null;
  phone_verified: boolean;
  rating_avg: number;
  rating_count: number;
  photos: { storage_path: string; kind: string; is_avatar: boolean }[] | null;
}

/** Perfil público (accesible sin sesión) para compartir por enlace. */
export async function getPublicProfile(id: string): Promise<PublicProfile | null> {
  const { data } = await supabase.rpc("public_profile", { p_id: id });
  return (data as PublicProfile) ?? null;
}
