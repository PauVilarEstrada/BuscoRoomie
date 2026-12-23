import { tx } from "./tx";
import { one } from "../types/db";
import type { Profile } from "../types/db";

export interface Completeness { percent: number; missing: string[] }

/** Calcula el % de perfil completo y qué falta (para gamificar el onboarding). */
export function profileCompleteness(p: Profile | null): Completeness {
  if (!p) return { percent: 0, missing: [] };
  const checks: { ok: boolean; label: string }[] = [];

  checks.push({ ok: !!p.name && !!p.birth_date, label: tx("datos básicos") });
  checks.push({ ok: p.bio.trim().length >= 30, label: tx("una bio con gancho") });
  checks.push({ ok: (p.photos?.filter((x) => x.kind === "person").length ?? 0) >= 2, label: tx("al menos 2 fotos") });
  checks.push({ ok: Object.values(p.prompts ?? {}).some((v) => v.trim()), label: tx("responder algún prompt") });
  checks.push({ ok: !!p.phone_verified, label: tx("verificar el teléfono") });

  const provider = one(p.provider_profiles);
  if (provider) {
    checks.push({ ok: (p.photos?.filter((x) => x.kind === "flat").length ?? 0) >= 3, label: tx("3 fotos del piso") });
    checks.push({ ok: !!provider.area_m2, label: tx("los m² del piso") });
    checks.push({ ok: !!provider.video_url, label: tx("un vídeo o tour") });
  }

  const done = checks.filter((c) => c.ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter((c) => !c.ok).map((c) => c.label),
  };
}
