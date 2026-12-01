import { describe, expect, it } from "vitest";
import { issuePow, verifyPow } from "../../server/security/crypto";
import { solvePow } from "./pow";

const SECRET = "test-secret-test-secret-test-secret-00";
const BITS = 14;

describe("captcha de prueba de trabajo", () => {
  it("el navegador resuelve retos que el servidor acepta", async () => {
    const challenge = issuePow(SECRET, BITS);
    const nonce = await solvePow(challenge);
    expect(verifyPow(SECRET, challenge, nonce)).toBe(true);
  });

  it("el servidor rechaza un nonce incorrecto o un reto manipulado", async () => {
    const challenge = issuePow(SECRET, BITS);
    const nonce = await solvePow(challenge);
    expect(verifyPow(SECRET, { ...challenge, bits: 1 }, nonce)).toBe(false);
    expect(verifyPow(SECRET, challenge, `${nonce}x`)).toBe(false);
  });
});
