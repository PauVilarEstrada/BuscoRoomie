/// <reference lib="dom" />
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/**
 * Lista de comprobación de lanzamiento: banner de cookies, avisos legales en
 * los 5 idiomas, formulario de contacto antispam, cero enlaces rotos, pantallas
 * sin desbordamiento en móvil/tablet/PC, instalable (PWA) y SEO.
 */
const LANGS = ["es", "ca", "en", "fr", "it"] as const;
const PUBLIC_PAGES = ["/", "/contacto", "/legal/notice", "/legal/privacy", "/legal/cookies", "/legal/terms", "/auth/login", "/auth/register", "/embajadores"];
const VIEWPORTS = [320, 375, 768, 1024, 1280];
const MIN_FILL_MS = 2600;
const OK = 200;

const setLang = (page: Page, lang: string) => page.addInitScript((l) => localStorage.setItem("br-lang", l), lang);

test.describe("banner de cookies", () => {
  test.use({ cookieChoice: "none" });

  test("aparece en la primera visita, se puede rechazar lo opcional y no vuelve", async ({ page }) => {
    await page.goto("/");
    const banner = page.getByRole("dialog").or(page.getByText(/Tu privacidad/)).first();
    await expect(banner).toBeVisible();
    await page.getByRole("button", { name: "Solo necesarias" }).click();
    await expect(banner).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem("br-consent"))).toBe("essential");
    await page.reload();
    await expect(page.getByText(/Tu privacidad/)).toBeHidden();
  });

  test("enlaza a la política de cookies de la app (no a un HTML suelto)", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Más info" }).click();
    await expect(page).toHaveURL(/\/legal\/cookies$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("cookies");
  });
});

test.describe("textos legales", () => {
  for (const lang of LANGS) {
    test(`aviso legal, privacidad, cookies y términos en ${lang}`, async ({ page }) => {
      await setLang(page, lang);
      const titles = new Set<string>();
      for (const doc of ["notice", "privacy", "cookies", "terms"]) {
        await page.goto(`/legal/${doc}`);
        const h1 = page.getByRole("heading", { level: 1 });
        await expect(h1).toBeVisible();
        titles.add((await h1.textContent()) ?? "");
        const text = (await page.locator("article").textContent()) ?? "";
        expect(text, `${doc}/${lang} tiene marcadores sin resolver`).not.toMatch(/\{(holder|holderId|address|email|domain)\}/);
        expect(text.length, `${doc}/${lang} muy corto`).toBeGreaterThan(1500);
      }
      expect(titles.size).toBe(4);
    });
  }

  test("los enlaces antiguos redirigen a las páginas actuales", async ({ page }) => {
    for (const [old, now] of [["/legal/privacidad", "privacy"], ["/legal/terminos", "terms"], ["/legal/aviso-legal", "notice"], ["/legal/cookies.html", "cookies"], ["/legal/privacidad.html", "privacy"]]) {
      await page.goto(old!);
      await expect(page).toHaveURL(new RegExp(`/legal/${now}$`));
    }
  });
});

test.describe("contacto", () => {
  test("hay un botón claro de contacto en la portada, el pie y las páginas legales", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Contacto" }).first()).toBeVisible();
    await page.goto("/legal/privacy");
    await page.getByRole("navigation", { name: /legal/i }).getByRole("link", { name: "Contacto" }).click();
    await expect(page).toHaveURL(/\/contacto$/);
  });

  test("el formulario envía el mensaje con prueba de trabajo", async ({ page }) => {
    await page.goto("/contacto");
    await page.getByLabel("Tu nombre").fill("Lucía Prueba");
    await page.getByLabel("Tu email").fill(`lucia-${Date.now()}@example.test`);
    await page.getByLabel("Asunto").fill("Duda de prueba");
    await page.getByLabel("Mensaje").fill("Hola, esto es una prueba automática del formulario de contacto.");
    await page.waitForTimeout(MIN_FILL_MS);
    await page.getByTestId("contact-submit").click();
    await expect(page.getByTestId("contact-sent")).toBeVisible();
  });

  test("valida los campos y el campo trampa no es visible", async ({ page }) => {
    await page.goto("/contacto");
    await expect(page.locator('input[name="website"]')).toBeHidden();
    await page.getByTestId("contact-submit").click();
    await expect(page.getByTestId("contact-sent")).toBeHidden();
    expect(await page.locator("form:invalid").count()).toBe(1);
  });
});

test.describe("cero enlaces rotos", () => {
  test("todas las páginas públicas cargan y sus enlaces internos llevan a páginas reales", async ({ page }) => {
    const seen = new Set<string>();
    const broken: string[] = [];
    const check = async (path: string) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      if (await page.getByTestId("not-found").count()) broken.push(path);
      return page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href") ?? ""));
    };
    const queue = [...PUBLIC_PAGES];
    // Rastrea hasta 40 páginas internas partiendo de las públicas.
    while (queue.length && seen.size < 40) {
      const path = queue.shift()!;
      if (seen.has(path)) continue;
      seen.add(path);
      const hrefs = await check(path);
      for (const h of hrefs) {
        if (h.startsWith("/") && !h.startsWith("//") && !h.startsWith("/api") && !h.startsWith("/app") && !h.startsWith("/admin") && !seen.has(h.split("#")[0]!)) queue.push(h.split("#")[0]!);
      }
    }
    expect(broken, `Enlaces rotos: ${broken.join(", ")}`).toEqual([]);
  });

  test("el sitemap solo lista páginas que existen", async ({ page, request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
    expect(urls.length).toBeGreaterThan(20);
    for (const path of urls.filter((_, i) => i % 7 === 0 || i < 8)) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(OK);
    }
    await page.goto(urls.find((u) => u.startsWith("/legal/"))!);
    await expect(page.getByTestId("not-found")).toHaveCount(0);
  });

  test("las rutas que no existen muestran el 404", async ({ page }) => {
    await page.goto("/esto-no-existe");
    await expect(page.getByTestId("not-found")).toBeVisible();
  });
});

test.describe("pantallas sin desbordamiento", () => {
  for (const width of VIEWPORTS) {
    test(`sin scroll horizontal a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of PUBLIC_PAGES) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} a ${width}px`).toBeLessThanOrEqual(1);
      }
    });
  }
});

test.describe("instalable como app", () => {
  test("manifest completo, iconos y capturas accesibles", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(OK);
    const m = await res.json();
    expect(m).toMatchObject({ display: "standalone", start_url: "/app", scope: "/", prefer_related_applications: false });
    const sizes = m.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(m.icons.some((i: { purpose: string }) => i.purpose === "maskable")).toBe(true);
    expect(m.screenshots.some((s: { form_factor: string }) => s.form_factor === "wide")).toBe(true);
    expect(m.screenshots.some((s: { form_factor: string }) => s.form_factor === "narrow")).toBe(true);
    for (const asset of [...m.icons, ...m.screenshots, ...m.shortcuts.flatMap((s: { icons: unknown[] }) => s.icons)]) {
      expect((await request.get((asset as { src: string }).src)).status(), (asset as { src: string }).src).toBe(OK);
    }
  });

  test("tiene service worker, icono de iOS y metadatos de app", async ({ page, request }) => {
    expect((await request.get("/sw.js")).status()).toBe(OK);
    expect((await request.get("/icons/apple-touch-icon.png")).status()).toBe(OK);
    await page.goto("/");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
  });
});

test.describe("SEO y vista previa", () => {
  test("la portada tiene título, descripción, canonical, Open Graph y datos estructurados", async ({ page, request }) => {
    await page.goto("/");
    const title = await page.title();
    expect(title.length).toBeGreaterThan(10);
    expect(title.length).toBeLessThanOrEqual(70);
    const desc = (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
    expect(desc.length).toBeGreaterThan(50);
    expect(desc.length).toBeLessThanOrEqual(170);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent()) ?? "{}");
    expect(ld["@graph"].map((n: { "@type": string }) => n["@type"])).toEqual(["Organization", "WebSite"]);
    const og = await request.get("/og-default.jpg");
    expect(og.status()).toBe(OK);
    expect(og.headers()["content-type"]).toContain("image/jpeg");
    expect((await request.get("/favicon.ico")).status()).toBe(OK);
    expect((await request.get("/favicon.svg")).status()).toBe(OK);
  });

  test("cada página pública tiene su propio título y el idioma de la página cambia", async ({ page }) => {
    const seen = new Set<string>();
    for (const path of ["/", "/contacto", "/legal/privacy", "/auth/login", "/auth/register"]) {
      await page.goto(path);
      // El título estático del HTML se sustituye cuando la página se monta.
      await expect.poll(() => page.title(), { message: path }).not.toBe("Convivo · Encuentra tu roomie ideal");
      seen.add(await page.title());
    }
    expect(seen.size).toBe(5);
    await setLang(page, "en");
    await page.goto("/contacto");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect.poll(() => page.title()).toContain("Contact");
  });

  test("robots.txt y sitemap están publicados", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Sitemap:");
    expect(robots).toContain("Disallow: /app");
    expect((await request.get("/sitemap.xml")).status()).toBe(OK);
  });
});

test.describe("pantallas de acceso", () => {
  test("una visita ve el registro aunque la API aún no haya respondido", async ({ page }) => {
    await page.route("**/api/auth/me", () => undefined); // no responde nunca
    await page.goto("/auth/register");
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test("con sesión previa se espera a la API antes de enseñar el formulario", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("br-session", "1"));
    await page.route("**/api/auth/me", () => undefined);
    await page.goto("/auth/login");
    await expect(page.locator(".animate-pulse")).toBeVisible(); // pantalla de espera
    await expect(page.locator('input[type="email"]')).toHaveCount(0);
  });
});
