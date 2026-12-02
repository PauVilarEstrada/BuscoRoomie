import { test as base } from "@playwright/test";

const OCTET = 250;
const octet = () => Math.floor(Math.random() * OCTET) + 1;

/**
 * Cada test simula una IP distinta (X-Forwarded-For): los límites por IP
 * (p. ej. 5 registros por hora) son de la app real y no deben saltar en la CI.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${octet()}.${octet()}.${octet()}` });
    await use(page);
  },
});

export { expect } from "@playwright/test";
