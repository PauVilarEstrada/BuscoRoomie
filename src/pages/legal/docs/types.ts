export interface LegalDoc {
  title: string;
  intro: string;
  sections: { h: string; p: string[] }[];
}

export type LegalSet = Record<"notice" | "privacy" | "cookies" | "terms", LegalDoc>;

/** Última revisión de los textos legales (aaaa-mm-dd). Cambiarla al editarlos. */
export const LEGAL_UPDATED = "2026-12-21";
