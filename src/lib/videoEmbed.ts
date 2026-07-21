/**
 * Convierte una URL de vídeo o tour virtual en su URL de incrustación (iframe).
 * Soporta YouTube, Vimeo, Matterport y Kuula (tours 360).
 */
export function embedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");

    if (host.includes("youtube.com")) {
      const id = u.searchParams.get("v");
      if (id) return `https://www.youtube.com/embed/${id}`;
      // formatos /embed/ o /shorts/
      const parts = u.pathname.split("/").filter(Boolean);
      const last = parts.pop();
      return last ? `https://www.youtube.com/embed/${last}` : null;
    }
    if (host === "youtu.be") return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;

    if (host.includes("vimeo.com")) {
      const id = u.pathname.split("/").filter(Boolean).pop();
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }

    // Tours virtuales 360
    if (host.includes("matterport.com")) {
      const m = u.searchParams.get("m");
      return m ? `https://my.matterport.com/show/?m=${m}` : url;
    }
    if (host.includes("kuula.co")) return url;

    return null;
  } catch {
    return null;
  }
}
