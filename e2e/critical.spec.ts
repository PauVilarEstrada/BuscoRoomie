import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const PASSWORD = "convivir-es-genial-42";
const uniqueEmail = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

async function register(page: Page, email: string) {
  await page.goto("/auth/register");
  await page.getByLabel(/correo electrónico|email/i).fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
  await page.getByRole("checkbox", { name: /acepto/i }).check();
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  // El registro resuelve una prueba de trabajo anti-bots en el navegador.
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Cuéntanos sobre ti" })).toBeVisible();
}

test.describe("público", () => {
  test("la portada carga y lleva al registro", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Convivo/i);
    await page.getByRole("link", { name: /registrarse gratis/i }).first().click();
    await expect(page).toHaveURL(/\/auth\/register/);
  });

  test("las páginas SEO por ciudad y el sitemap responden", async ({ request }) => {
    const city = await request.get("/habitaciones/barcelona");
    expect(city.ok()).toBeTruthy();
    expect(await city.text()).toContain("Habitaciones en Barcelona");
    const sitemap = await request.get("/sitemap.xml");
    expect(await sitemap.text()).toContain("/habitaciones/madrid");
  });

  test("las rutas privadas piden iniciar sesión", async ({ page }) => {
    await page.goto("/app");
    await expect(page).toHaveURL(/\/auth\/login|\/$/);
  });
});

test.describe("cuenta", () => {
  test("registro, cierre de sesión y vuelta a entrar", async ({ page }) => {
    const email = uniqueEmail(test.info().project.name);
    await register(page, email);

    // Cierra la sesión desde el propio navegador (misma cookie httpOnly).
    const out = await page.request.post("/api/auth/logout", { headers: { origin: new URL(page.url()).origin } });
    expect(out.ok()).toBeTruthy();

    await page.goto("/auth/login");
    await page.getByLabel(/correo electrónico|email/i).fill(email);
    await page.getByLabel("Contraseña", { exact: true }).fill("contraseña-incorrecta");
    await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
    await expect(page.getByRole("alert")).toBeVisible();

    await page.getByLabel("Contraseña", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
    await expect(page).toHaveURL(/\/onboarding/);
  });

  test("las cabeceras de seguridad de la API están presentes", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
    expect(res.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  });
});
