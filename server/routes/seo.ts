/**
 * Páginas públicas por ciudad y barrio ("Habitaciones en Gràcia, Barcelona"),
 * renderizadas en el servidor para buscadores y redes sociales, y sitemap.xml
 * dinámico. Solo muestran datos públicos del anuncio (precio, zona, foto del
 * piso y nombre de pila); para contactar hay que registrarse.
 */
import { Hono } from "hono";
import { asUser } from "../db.js";
import { env } from "../env.js";
import type { AppEnv, Ctx } from "../http.js";
import { publicBase } from "../storage.js";
import { METROS, slugify, type Metro } from "../../shared/cities.js";

const NO_USER = "00000000-0000-0000-0000-000000000000";
const LISTINGS_LIMIT = 24;
const CACHE = "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400";

interface Listing {
  profile_id: string;
  name: string;
  flat_location: string;
  price: number;
  bills_included: boolean | null;
  room_has_bathroom: boolean | null;
  room_furnished: boolean | null;
  total_people: number;
  verified_at: Date | null;
  photo: string | null;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); // eslint-disable-line ts-patterns/require-regex-example -- escapa &, <, > y "

const originOf = (c: Ctx) => env().APP_ORIGIN ?? new URL(c.req.url).origin;

function findArea(metro: Metro, slug: string): string | null {
  return [...metro.neighborhoods, ...metro.towns].find((a) => slugify(a) === slug) ?? null;
}

async function listings(term: string): Promise<Listing[]> {
  return asUser(NO_USER, (tx) => tx<Listing[]>`
    select v.profile_id, split_part(p.name, ' ', 1) as name, v.flat_location, v.price, v.bills_included,
           v.room_has_bathroom, v.room_furnished, v.total_people, v.verified_at,
           (select ph.storage_path from public.photos ph where ph.profile_id = v.profile_id and ph.kind = 'flat'
             order by ph.position limit 1) as photo
      from public.provider_profiles v join public.profiles p on p.id = v.profile_id
     where v.available and not p.is_banned and not public.is_paused(p)
       and extensions.unaccent(lower(v.flat_location)) like '%' || extensions.unaccent(lower(${term})) || '%'
     order by v.verified_at desc nulls last, v.updated_at desc
     limit ${LISTINGS_LIMIT}`);
}

function page(c: Ctx, opts: { title: string; description: string; path: string; body: string }) {
  const origin = originOf(c);
  const url = `${origin}${opts.path}`;
  const html = `<!doctype html>
<html lang="es"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(opts.title)}</title>
<meta name="description" content="${escapeHtml(opts.description)}">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<meta property="og:type" content="website"><meta property="og:site_name" content="Convivo">
<meta property="og:title" content="${escapeHtml(opts.title)}"><meta property="og:description" content="${escapeHtml(opts.description)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${origin}/icons/icon-512.png">
<style>
:root{color-scheme:light dark;--b:#5b4bdb;--fg:#14141f;--mu:#5d5d72;--bg:#f7f7fb;--s:#fff;--l:#e6e6ee}
@media(prefers-color-scheme:dark){:root{--fg:#ededf5;--mu:#a3a3b8;--bg:#0c0c14;--s:#15151f;--l:#2a2a3a}}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--fg)}
a{color:inherit}header,main,footer{max-width:1080px;margin:auto;padding:20px}
header{display:flex;justify-content:space-between;align-items:center}.logo{font-weight:800;font-size:20px;text-decoration:none}
.cta{background:var(--b);color:#fff;padding:10px 18px;border-radius:12px;text-decoration:none;font-weight:600;display:inline-block}
h1{font-size:clamp(28px,5vw,44px);line-height:1.1;margin:24px 0 8px}p.lead{color:var(--mu);font-size:18px;max-width:680px}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));margin:24px 0}
.card{background:var(--s);border:1px solid var(--l);border-radius:18px;overflow:hidden;text-decoration:none}
.card img,.ph{width:100%;aspect-ratio:4/3;object-fit:cover;display:block;background:linear-gradient(135deg,#a9acf7,#ff7b65)}
.card div{padding:12px 14px}.price{font-weight:800;font-size:20px}.muted{color:var(--mu);font-size:14px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}.chips a{border:1px solid var(--l);background:var(--s);border-radius:999px;padding:6px 12px;font-size:14px;text-decoration:none}
.badge{display:inline-block;font-size:12px;font-weight:700;color:#047857;background:#d1fae5;border-radius:999px;padding:2px 8px;margin-left:6px}
footer{color:var(--mu);font-size:14px;border-top:1px solid var(--l);margin-top:40px}
</style></head><body>
<header><a class="logo" href="/">convivo</a><a class="cta" href="/auth/register">Regístrate gratis</a></header>
<main>${opts.body}</main>
<footer><p>Convivo conecta a personas que buscan piso compartido en Barcelona, Madrid y Valencia. Gratis, sin comisiones.</p>
<p>${METROS.map((m) => `<a href="/habitaciones/${m.id}">Habitaciones en ${m.name}</a>`).join(" · ")}</p></footer>
</body></html>`;
  c.header("Cache-Control", CACHE);
  return c.html(html);
}

function listingCards(rows: Listing[]): string {
  if (rows.length === 0) {
    return `<p class="muted">Aún no hay habitaciones publicadas aquí. <a href="/auth/register">Publica la tuya gratis</a> o crea una alerta para que te avisemos.</p>`;
  }
  const base = publicBase();
  return `<div class="grid">${rows.map((r) => {
    const features = [r.bills_included ? "gastos incluidos" : null, r.room_has_bathroom ? "baño propio" : null, r.room_furnished ? "amueblada" : null, `${r.total_people} personas`]
      .filter(Boolean).join(" · ");
    const img = r.photo ? `<img src="${base}${escapeHtml(r.photo)}" alt="Habitación en ${escapeHtml(r.flat_location)}" loading="lazy">` : `<span class="ph"></span>`;
    return `<a class="card" href="/u/${r.profile_id}">${img}<div><span class="price">${r.price} €/mes</span>${r.verified_at ? '<span class="badge">Piso verificado</span>' : ""}
<p class="muted">${escapeHtml(r.flat_location)}<br>${escapeHtml(features)}<br>Publicado por ${escapeHtml(r.name)}</p></div></a>`;
  }).join("")}</div>`;
}

export const seoRoutes = new Hono<AppEnv>()

  .get("/habitaciones", (c) =>
    page(c, {
      title: "Habitaciones y compañeros de piso en Barcelona, Madrid y Valencia · Convivo",
      description: "Encuentra habitación o compañero de piso compatible en Barcelona, Madrid y Valencia. Gratis y sin comisiones.",
      path: "/habitaciones",
      body: `<h1>Habitaciones para compartir</h1><p class="lead">Elige tu ciudad y encuentra gente compatible con tu forma de vivir.</p>
<div class="chips">${METROS.map((m) => `<a href="/habitaciones/${m.id}">${m.name}</a>`).join("")}</div>`,
    }),
  )

  .get("/habitaciones/:city", async (c) => {
    const metro = METROS.find((m) => m.id === c.req.param("city"));
    if (!metro) return c.redirect("/habitaciones");
    const rows = await listings(metro.name);
    return page(c, {
      title: `Habitaciones en ${metro.name} para compartir piso · Convivo`,
      description: `${rows.length ? `${rows.length} habitaciones` : "Habitaciones"} en ${metro.name} y su área metropolitana. Encuentra compañero de piso compatible, gratis y sin comisiones.`,
      path: `/habitaciones/${metro.id}`,
      body: `<h1>Habitaciones en ${metro.name}</h1>
<p class="lead">Pisos compartidos y compañeros de piso en ${metro.name}. Haz match con gente que encaja con tu presupuesto, horarios y estilo de vida.</p>
<p><a class="cta" href="/auth/register">Busca en ${metro.name} gratis</a></p>
${listingCards(rows)}
<h2>Barrios de ${metro.name}</h2><div class="chips">${metro.neighborhoods.map((n) => `<a href="/habitaciones/${metro.id}/${slugify(n)}">${escapeHtml(n)}</a>`).join("")}</div>
<h2>Área metropolitana</h2><div class="chips">${metro.towns.map((t) => `<a href="/habitaciones/${metro.id}/${slugify(t)}">${escapeHtml(t)}</a>`).join("")}</div>`,
    });
  })

  .get("/habitaciones/:city/:area", async (c) => {
    const metro = METROS.find((m) => m.id === c.req.param("city"));
    const area = metro ? findArea(metro, c.req.param("area")) : null;
    if (!metro || !area) return c.redirect(metro ? `/habitaciones/${metro.id}` : "/habitaciones");
    const rows = await listings(area);
    return page(c, {
      title: `Habitaciones en ${area}, ${metro.name} · Convivo`,
      description: `Habitaciones en ${area} (${metro.name}) para compartir piso. Encuentra compañeros compatibles, gratis y sin comisiones.`,
      path: `/habitaciones/${metro.id}/${slugify(area)}`,
      body: `<p class="muted"><a href="/habitaciones/${metro.id}">${metro.name}</a> › ${escapeHtml(area)}</p>
<h1>Habitaciones en ${escapeHtml(area)}</h1>
<p class="lead">Encuentra habitación o compañero de piso en ${escapeHtml(area)}. Te mostramos solo a personas compatibles contigo.</p>
<p><a class="cta" href="/auth/register">Busca en ${escapeHtml(area)}</a></p>
${listingCards(rows)}`,
    });
  })

  .get("/sitemap.xml", (c) => {
    const origin = originOf(c);
    const urls = [
      "/", "/habitaciones", "/legal/privacidad", "/legal/cookies", "/legal/terminos",
      ...METROS.flatMap((m) => [`/habitaciones/${m.id}`, ...[...m.neighborhoods, ...m.towns].map((a) => `/habitaciones/${m.id}/${slugify(a)}`)]),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${origin}${u}</loc></url>`).join("\n")}\n</urlset>`;
    c.header("Content-Type", "application/xml; charset=utf-8");
    c.header("Cache-Control", CACHE);
    return c.body(xml);
  });
