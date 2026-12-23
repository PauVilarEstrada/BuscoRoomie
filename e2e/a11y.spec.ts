import AxeBuilder from "@axe-core/playwright";
import { createHash } from "node:crypto";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/**
 * Accesibilidad automática (WCAG 2.2 A/AA) con axe en las pantallas clave.
 * Falla si hay incidencias graves o críticas.
 */
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const BLOCKING = new Set(["serious", "critical"]);

async function audit(page: Page, name: string) {
  // Si la página navega justo durante el análisis (p. ej. recarga de Vite en frío), se repite una vez.
  const run = () => new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const result = await run().catch(async () => {
    await page.waitForLoadState("networkidle");
    return run();
  });
  const blocking = result.violations.filter((v) => BLOCKING.has(v.impact ?? ""));
  const summary = blocking.map((v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
  expect.soft(summary, `Incidencias de accesibilidad en ${name}`).toEqual([]);
}

/** Resuelve el reto anti-bots como el navegador. */
function solvePow(c: { salt: string; bits: number }): string {
  const ok = (d: Buffer) => {
    const full = Math.floor(c.bits / 8);
    const rest = c.bits % 8;
    return d.subarray(0, full).every((b) => b === 0) && (rest === 0 || (d[full] ?? 0) >> (8 - rest) === 0);
  };
  return String(Array.from({ length: 1 << 24 }, (_, i) => i).find((n) => ok(createHash("sha256").update(`${c.salt}:${n}`).digest())));
}

async function signIn(page: Page) {
  await page.goto("/");
  const origin = new URL(page.url()).origin;
  const headers = { origin };
  const ch = await (await page.request.get("/api/auth/challenge")).json();
  const email = `a11y-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  await page.request.post("/api/auth/register", { headers, data: { email, password: "convivir-es-genial-42", acceptTerms: true, pow: { challenge: ch, nonce: solvePow(ch) } } });
  await page.request.put("/api/profile/base", { headers, data: { name: "Lucía", last_name: null, birth_date: "1998-04-12", location: "Gràcia, Barcelona", gender: "mujer", occupation: "estudiante", bio: "Estudiante de diseño, ordenada y tranquila." } });
  await page.request.put("/api/profile/role", { headers, data: { role: "room_seeker", data: {
    budget_max: 600, zones: ["Gràcia, Barcelona"], move_in_date: "2027-01-15", stay_length: "larga", accepts_pets: false, private_bathroom: false,
    furnished: true, gender_pref: "indiferente", tidiness: 4, social_life: 3, schedule: 3, smoker: false } } });
}

test.describe("accesibilidad", () => {
  for (const [name, path] of [
    ["portada", "/"], ["registro", "/auth/register"], ["acceso", "/auth/login"], ["privacidad", "/legal/privacidad"], ["embajadores", "/embajadores"],
  ] as const) {
    test(`público: ${name}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await audit(page, name);
    });
  }

  test("app con sesión", async ({ page }) => {
    await signIn(page);
    for (const path of ["/app/match", "/app/feed", "/app/messages", "/app/settings", "/app/settings?tab=avisos", "/app/visits"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await audit(page, path);
    }
  });
});

test.describe("accesibilidad en modo oscuro", () => {
  test.use({ colorScheme: "dark" });

  test("portada y app", async ({ page }) => {
    await page.addInitScript(() => {
      try { localStorage.setItem("br-theme", "dark"); } catch { /* sin almacenamiento */ }
    });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await audit(page, "portada (oscuro)");
    await signIn(page);
    for (const path of ["/app/match", "/app/feed", "/app/settings"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await audit(page, `${path} (oscuro)`);
    }
  });
});
