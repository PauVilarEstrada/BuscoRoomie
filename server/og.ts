/**
 * Imagen para compartir (Open Graph, 1200×630) generada en el servidor con
 * sharp: la foto del anuncio a sangre, un degradado y el logotipo. Sin texto
 * rasterizado (los servidores sin fuentes lo pintarían mal): el título y el
 * precio van en og:title / og:description, que las redes muestran aparte.
 */
import { env } from "./env.js";
import { publicBase, readLocal } from "./storage.js";

const W = 1200;
const H = 630;
const LOGO = 132;
const MARGIN = 48;
const JPEG_QUALITY = 82;

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="${LOGO}" height="${LOGO}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a72ee"/><stop offset="1" stop-color="#4d3dc1"/></linearGradient></defs><rect width="40" height="40" rx="11" fill="url(#g)"/><path d="M9 21.5 20 12l11 9.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 20v8.5h5.5V24a1.5 1.5 0 0 1 3 0v4.5H27V20" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="29.5" cy="11.5" r="3.2" fill="#ff7b65"/></svg>`;

const SHADE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0.45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#14141f" stop-opacity="0.75"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/></svg>`;

const BRAND_BG = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a9acf7"/><stop offset="1" stop-color="#ff7b65"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#b)"/></svg>`;

async function readPhoto(path: string): Promise<Uint8Array | null> {
  if (!env().SUPABASE_URL) return readLocal("photos", path).catch(() => null);
  const res = await fetch(`${publicBase()}${path}`).catch(() => null);
  return res?.ok ? new Uint8Array(await res.arrayBuffer()) : null;
}

/** JPEG 1200×630 con la foto (o el degradado de marca si no hay) y el logotipo. */
export async function ogImage(photoPath: string | null): Promise<Uint8Array> {
  const { default: sharp } = await import("sharp");
  const photo = photoPath ? await readPhoto(photoPath) : null;
  const background = photo
    ? sharp(photo).resize(W, H, { fit: "cover", position: "attention" })
    : sharp(Buffer.from(BRAND_BG));
  const out = await background
    .composite([
      { input: Buffer.from(SHADE_SVG), top: 0, left: 0 },
      { input: Buffer.from(LOGO_SVG), top: H - LOGO - MARGIN, left: MARGIN },
    ])
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer();
  return new Uint8Array(out);
}
