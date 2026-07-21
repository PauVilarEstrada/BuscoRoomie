import type { Photo } from "../types/db";
import { photoUrl } from "../services/profileService";

/** Foto de perfil: la marcada como avatar o, si no hay, la primera personal. */
export function avatarPhoto(photos?: Photo[] | null): Photo | null {
  const person = (photos ?? []).filter((p) => p.kind === "person");
  if (person.length === 0) return null;
  return (
    person.find((p) => p.is_avatar) ??
    [...person].sort((a, b) => a.position - b.position)[0]
  );
}

export function avatarUrl(photos?: Photo[] | null): string | null {
  const p = avatarPhoto(photos);
  return p ? photoUrl(p.storage_path) : null;
}
