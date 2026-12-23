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
import { estimateCommute, UNIVERSITIES, universityLabel, type University } from "../../shared/universities.js";
import { ogImage } from "../og.js";

const NO_USER = "00000000-0000-0000-0000-000000000000";
const LISTINGS_LIMIT = 24;
const CACHE = "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400";
const OG_CACHE = "public, max-age=86400, s-maxage=604800";
const NEAR_UNI_M = 3500;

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
  lat: number | null;
  lng: number | null;
  distance_m?: number | null;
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
           v.room_has_bathroom, v.room_furnished, v.total_people, v.verified_at, v.lat, v.lng,
           (select ph.storage_path from public.photos ph where ph.profile_id = v.profile_id and ph.kind = 'flat'
             order by ph.position limit 1) as photo
      from public.provider_profiles v join public.profiles p on p.id = v.profile_id
     where v.available and not p.is_banned and not public.is_paused(p)
       and extensions.unaccent(lower(v.flat_location)) like '%' || extensions.unaccent(lower(${term})) || '%'
     order by v.verified_at desc nulls last, v.updated_at desc
     limit ${LISTINGS_LIMIT}`);
}

// UUID v4 canónico: "1b4e28ba-2fa1-4d3b-9b1e-6d2a9a1c0f00" sí; "abc" o "1b4e28ba2fa1" no.
// https://regex101.com/?flavor=javascript&regex=%5E%5B0-9a-f%5D%7B8%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B4%7D-%5B0-9a-f%5D%7B12%7D%24
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ShareCard { name: string; where: string; price: number | null; people: number | null; verified: boolean; photo: string | null }

/** Datos mínimos y públicos de un perfil para la vista previa al compartir. */
async function shareCard(id: string): Promise<ShareCard | null> {
  const [row] = await asUser(NO_USER, (tx) => tx<ShareCard[]>`
    select split_part(p.name, ' ', 1) as name,
           coalesce(nullif(v.flat_location, ''), split_part(p.location, ',', 1)) as "where",
           case when v.available then v.price end as price, v.total_people as people, v.verified_at is not null as verified,
           coalesce(
             (select ph.storage_path from public.photos ph where ph.profile_id = p.id and ph.kind = 'flat' order by ph.position limit 1),
             (select ph.storage_path from public.photos ph where ph.profile_id = p.id and ph.kind = 'person' order by ph.is_avatar desc, ph.position limit 1)
           ) as photo
      from public.profiles p left join public.provider_profiles v on v.profile_id = p.id
     where p.id = ${id} and not p.is_banned and not p.is_admin and not public.is_paused(p)`);
  return row ?? null;
}

async function listingsNear(u: University): Promise<Listing[]> {
  return asUser(NO_USER, (tx) => tx<Listing[]>`
    select * from (
      select v.profile_id, split_part(p.name, ' ', 1) as name, v.flat_location, v.price, v.bills_included,
             v.room_has_bathroom, v.room_furnished, v.total_people, v.verified_at, v.lat, v.lng,
             public.distance_m(v.lat, v.lng, ${u.lat}, ${u.lng}) as distance_m,
             (select ph.storage_path from public.photos ph where ph.profile_id = v.profile_id and ph.kind = 'flat'
               order by ph.position limit 1) as photo
        from public.provider_profiles v join public.profiles p on p.id = v.profile_id
       where v.available and not p.is_banned and not public.is_paused(p) and v.lat is not null and v.lng is not null
    ) x where x.distance_m <= ${NEAR_UNI_M}
    order by x.distance_m limit ${LISTINGS_LIMIT}`);
}

/** JSON-LD seguro dentro de <script> (sin cierre de etiqueta posible). */
const jsonLd = (data: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`; // eslint-disable-line ts-patterns/require-regex-example -- escapa "<"

function breadcrumbs(origin: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${origin}${it.path}` })),
  };
}

function itemList(origin: string, name: string, rows: Listing[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: rows.length,
    itemListElement: rows.map((r, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${origin}/s/${r.profile_id}`,
      item: {
        "@type": "Accommodation",
        name: `Habitación en ${r.flat_location}`,
        url: `${origin}/s/${r.profile_id}`,
        address: { "@type": "PostalAddress", addressLocality: r.flat_location, addressCountry: "ES" },
        ...(r.lat != null && r.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: r.lat, longitude: r.lng } } : {}),
        offers: { "@type": "Offer", price: r.price, priceCurrency: "EUR", availability: "https://schema.org/InStock",
          priceSpecification: { "@type": "UnitPriceSpecification", price: r.price, priceCurrency: "EUR", unitText: "MONTH" } },
      },
    })),
  };
}

function page(c: Ctx, opts: { title: string; description: string; path: string; body: string; head?: string; image?: string; robots?: string }) {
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
<meta property="og:url" content="${url}"><meta property="og:image" content="${opts.image ?? `${origin}/icons/icon-512.png`}">
<meta name="twitter:card" content="${opts.image ? "summary_large_image" : "summary"}">${opts.robots ? `<meta name="robots" content="${opts.robots}">` : ""}
${opts.head ?? ""}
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
    const near = r.distance_m != null ? `<br>A ${(r.distance_m / 1000).toFixed(1).replace(".", ",")} km` : "";
    return `<a class="card" href="/s/${r.profile_id}">${img}<div><span class="price">${r.price} €/mes</span>${r.verified_at ? '<span class="badge">Piso verificado</span>' : ""}
<p class="muted">${escapeHtml(r.flat_location)}<br>${escapeHtml(features)}${near}<br>Publicado por ${escapeHtml(r.name)}</p></div></a>`;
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
    const unis = UNIVERSITIES.filter((u) => u.city === metro.id);
    const origin = originOf(c);
    return page(c, {
      head: jsonLd([
        breadcrumbs(origin, [{ name: "Habitaciones", path: "/habitaciones" }, { name: metro.name, path: `/habitaciones/${metro.id}` }]),
        itemList(origin, `Habitaciones en ${metro.name}`, rows),
      ]),
      title: `Habitaciones en ${metro.name} para compartir piso · Convivo`,
      description: `${rows.length ? `${rows.length} habitaciones` : "Habitaciones"} en ${metro.name} y su área metropolitana. Encuentra compañero de piso compatible, gratis y sin comisiones.`,
      path: `/habitaciones/${metro.id}`,
      body: `<h1>Habitaciones en ${metro.name}</h1>
<p class="lead">Pisos compartidos y compañeros de piso en ${metro.name}. Haz match con gente que encaja con tu presupuesto, horarios y estilo de vida.</p>
<p><a class="cta" href="/auth/register">Busca en ${metro.name} gratis</a></p>
${listingCards(rows)}
<h2>Barrios de ${metro.name}</h2><div class="chips">${metro.neighborhoods.map((n) => `<a href="/habitaciones/${metro.id}/${slugify(n)}">${escapeHtml(n)}</a>`).join("")}</div>
<h2>Área metropolitana</h2><div class="chips">${metro.towns.map((t) => `<a href="/habitaciones/${metro.id}/${slugify(t)}">${escapeHtml(t)}</a>`).join("")}</div>
<h2>Cerca de tu universidad</h2><div class="chips">${unis.map((u) => `<a href="/habitaciones/${metro.id}/cerca-de/${u.id}">${escapeHtml(universityLabel(u))}</a>`).join("")}</div>`,
    });
  })

  .get("/habitaciones/:city/:area", async (c) => {
    const metro = METROS.find((m) => m.id === c.req.param("city"));
    const area = metro ? findArea(metro, c.req.param("area")) : null;
    if (!metro || !area) return c.redirect(metro ? `/habitaciones/${metro.id}` : "/habitaciones");
    const rows = await listings(area);
    const origin = originOf(c);
    return page(c, {
      head: jsonLd([
        breadcrumbs(origin, [
          { name: "Habitaciones", path: "/habitaciones" }, { name: metro.name, path: `/habitaciones/${metro.id}` },
          { name: area, path: `/habitaciones/${metro.id}/${slugify(area)}` },
        ]),
        itemList(origin, `Habitaciones en ${area}`, rows),
      ]),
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

  .get("/habitaciones/:city/cerca-de/:uni", async (c) => {
    const metro = METROS.find((m) => m.id === c.req.param("city"));
    const uni = UNIVERSITIES.find((u) => u.id === c.req.param("uni") && u.city === metro?.id);
    if (!metro || !uni) return c.redirect(metro ? `/habitaciones/${metro.id}` : "/habitaciones");
    const rows = await listingsNear(uni);
    const origin = originOf(c);
    const path = `/habitaciones/${metro.id}/cerca-de/${uni.id}`;
    const withTimes = rows.map((r) => {
      const e = r.lat != null && r.lng != null ? estimateCommute({ lat: r.lat, lng: r.lng }, uni) : null;
      return { ...r, flat_location: e ? `${r.flat_location} · ~${e.transitMin} min en transporte` : r.flat_location };
    });
    return page(c, {
      head: jsonLd([
        breadcrumbs(origin, [
          { name: "Habitaciones", path: "/habitaciones" }, { name: metro.name, path: `/habitaciones/${metro.id}` },
          { name: `Cerca de ${uni.short}`, path },
        ]),
        itemList(origin, `Habitaciones cerca de ${uni.name} (${uni.campus})`, rows),
      ]),
      title: `Habitaciones cerca de la ${uni.short} (${uni.campus}) · Convivo`,
      description: `Habitaciones a menos de ${NEAR_UNI_M / 1000} km del ${uni.campus} de la ${uni.name}. Pisos compartidos para estudiantes y Erasmus, gratis y sin comisiones.`,
      path,
      body: `<p class="muted"><a href="/habitaciones/${metro.id}">${metro.name}</a> › Cerca de ${escapeHtml(uni.short)}</p>
<h1>Habitaciones cerca de la ${escapeHtml(uni.short)}</h1>
<p class="lead">${escapeHtml(uni.name)} · ${escapeHtml(uni.campus)}. Pisos compartidos a menos de ${NEAR_UNI_M / 1000} km, con el tiempo aproximado de trayecto.</p>
<p><a class="cta" href="/auth/register">Busca cerca de la ${escapeHtml(uni.short)}</a></p>
${listingCards(withTimes)}
<h2>Otras universidades en ${metro.name}</h2><div class="chips">${UNIVERSITIES.filter((u) => u.city === metro.id && u.id !== uni.id).map((u) => `<a href="/habitaciones/${metro.id}/cerca-de/${u.id}">${escapeHtml(universityLabel(u))}</a>`).join("")}</div>`,
    });
  })

  /**
   * Página para compartir un perfil o anuncio (/s/:id): vista previa rica en
   * WhatsApp, Instagram, Telegram… y redirección inmediata al perfil.
   */
  .get("/s/:id", async (c) => {
    const id = c.req.param("id");
    const card = UUID_RE.test(id) ? await shareCard(id) : null;
    if (!card) return c.redirect("/habitaciones");
    const origin = originOf(c);
    const target = `/u/${id}`;
    const title = card.price
      ? `Habitación en ${card.where} · ${card.price} €/mes`
      : `${card.name} busca piso en ${card.where}`;
    const description = card.price
      ? `${card.people ? `Piso de ${card.people} personas. ` : ""}${card.verified ? "Piso verificado por Convivo. " : ""}Escríbele gratis en Convivo.`
      : "Mira su perfil y su compatibilidad contigo en Convivo. Gratis y sin comisiones.";
    return page(c, {
      title: `${title} · Convivo`,
      description,
      path: `/s/${id}`,
      image: `${origin}/api/seo/og/${id}.jpg`,
      robots: "noindex, follow",
      head: `<meta http-equiv="refresh" content="0; url=${target}">`,
      body: `<h1>${escapeHtml(title)}</h1><p class="lead">${escapeHtml(description)}</p><p><a class="cta" href="${target}">Ver en Convivo</a></p>`,
    });
  })

  .get("/og/:file", async (c) => {
    const id = c.req.param("file").replace(/\.jpg$/, ""); // eslint-disable-line ts-patterns/require-regex-example -- quita la extensión ".jpg"
    const card = UUID_RE.test(id) ? await shareCard(id) : null;
    const img = await ogImage(card?.photo ?? null);
    c.header("Content-Type", "image/jpeg");
    c.header("Cache-Control", OG_CACHE);
    return c.body(img.buffer.slice(img.byteOffset, img.byteOffset + img.byteLength) as ArrayBuffer);
  })

  /** robots.txt con la URL absoluta del sitemap del dominio en el que se sirve. */
  .get("/robots.txt", (c) => {
    c.header("Content-Type", "text/plain; charset=utf-8");
    c.header("Cache-Control", CACHE);
    return c.body(`User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /admin\nDisallow: /onboarding\nDisallow: /api/\nAllow: /api/seo/og/\n\nSitemap: ${originOf(c)}/sitemap.xml\n`);
  })

  .get("/sitemap.xml", (c) => {
    const origin = originOf(c);
    const urls = [
      "/", "/habitaciones", "/contacto", "/legal/notice", "/legal/privacy", "/legal/cookies", "/legal/terms",
      ...METROS.flatMap((m) => [`/habitaciones/${m.id}`, ...[...m.neighborhoods, ...m.towns].map((a) => `/habitaciones/${m.id}/${slugify(a)}`)]),
      ...UNIVERSITIES.map((u) => `/habitaciones/${u.city}/cerca-de/${u.id}`),
      "/embajadores",
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${origin}${u}</loc></url>`).join("\n")}\n</urlset>`;
    c.header("Content-Type", "application/xml; charset=utf-8");
    c.header("Cache-Control", CACHE);
    return c.body(xml);
  });
