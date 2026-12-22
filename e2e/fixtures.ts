import { test as base } from "@playwright/test";

const OCTET = 250;
const octet = () => Math.floor(Math.random() * OCTET) + 1;

/**
 * Cada test simula una IP distinta (X-Forwarded-For): los límites por IP
 * (p. ej. 5 registros por hora) son de la app real y no deben saltar en la CI.
 */
export const test = base.extend<{ cookieChoice: "essential" | "none" }>({
  /** Por defecto el banner de cookies ya está resuelto, para no tapar la interfaz. */
  cookieChoice: ["essential", { option: true }],
  page: async ({ page, cookieChoice }, use) => {
    await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${octet()}.${octet()}.${octet()}` });
    if (cookieChoice !== "none") await page.addInitScript(() => localStorage.setItem("br-consent", "essential"));
    await use(page);
  },
});

export { expect } from "@playwright/test";
