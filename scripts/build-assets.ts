/**
 * Genera los recursos de marca estáticos a partir del logo:
 *   public/og-default.jpg        1200×630, vista previa al compartir (Open Graph / X / WhatsApp)
 *   public/favicon.ico           16/32/48 px (PNG dentro de ICO)
 *   public/icons/*.webp          capturas del manifiesto en WebP (si hay un .png nuevo)
 *   public/icons/icon-512.png    reoptimizado (paleta) para pesar menos
 *
 *   npx tsx scripts/build-assets.ts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const PUBLIC = join(process.cwd(), "public");
const OG_W = 1200;
const OG_H = 630;
const ICO_SIZES = [16, 32, 48];
const ICO_HEADER = 6;
const ICO_ENTRY = 16;
const WEBP_QUALITY = 82;
const JPG_QUALITY = 86;

const logo = readFileSync(join(PUBLIC, "favicon.svg"));

async function og() {
  const mark = await sharp(logo, { density: 600 }).resize(220, 220).png().toBuffer();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_W}" height="${OG_H}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a72ee"/><stop offset="1" stop-color="#3b2fa3"/></linearGradient></defs>
    <rect width="${OG_W}" height="${OG_H}" fill="url(#g)"/>
    <circle cx="1080" cy="80" r="260" fill="#ffffff" fill-opacity="0.07"/>
    <circle cx="140" cy="600" r="220" fill="#ffffff" fill-opacity="0.06"/>
    <text x="360" y="290" font-family="DejaVu Sans, Arial, sans-serif" font-size="108" font-weight="800" fill="#ffffff">Convivo</text>
    <text x="360" y="372" font-family="DejaVu Sans, Arial, sans-serif" font-size="42" fill="#ffffff" fill-opacity="0.92">Encuentra habitación y roomie ideal</text>
    <text x="360" y="436" font-family="DejaVu Sans, Arial, sans-serif" font-size="32" fill="#ffffff" fill-opacity="0.75">Barcelona · Madrid · Valencia — 100 % gratis</text>
  </svg>`;
  await sharp(Buffer.from(svg)).composite([{ input: mark, left: 100, top: 205 }]).jpeg({ quality: JPG_QUALITY, mozjpeg: true }).toFile(join(PUBLIC, "og-default.jpg"));
}

async function ico() {
  const images = await Promise.all(ICO_SIZES.map((s) => sharp(logo, { density: 600 }).resize(s, s).png().toBuffer()));
  const header = Buffer.alloc(ICO_HEADER);
  header.writeUInt16LE(1, 2); // tipo: icono
  header.writeUInt16LE(images.length, 4);
  let offset = ICO_HEADER + ICO_ENTRY * images.length;
  const entries = images.map((img, i) => {
    const e = Buffer.alloc(ICO_ENTRY);
    const size = ICO_SIZES[i]!;
    e.writeUInt8(size, 0);
    e.writeUInt8(size, 1);
    e.writeUInt16LE(1, 4); // planos
    e.writeUInt16LE(32, 6); // bits por píxel
    e.writeUInt32LE(img.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += img.length;
    return e;
  });
  writeFileSync(join(PUBLIC, "favicon.ico"), Buffer.concat([header, ...entries, ...images]));
}

async function webp() {
  // Las capturas ya están en WebP; si se vuelve a poner un PNG nuevo, se convierte.
  for (const name of ["screenshot-wide", "screenshot-narrow"]) {
    const png = join(PUBLIC, "icons", `${name}.png`);
    if (!existsSync(png)) continue;
    await sharp(png).webp({ quality: WEBP_QUALITY }).toFile(join(PUBLIC, "icons", `${name}.webp`));
  }
  const icon = join(PUBLIC, "icons", "icon-512.png");
  writeFileSync(icon, await sharp(icon).png({ palette: true, quality: 90, compressionLevel: 9 }).toBuffer());
}

await og();
await ico();
await webp();
console.log("Recursos generados en public/");
