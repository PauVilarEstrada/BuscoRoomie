import { describe, expect, it } from "vitest";
import { detectRisk } from "../server/safety.js";

describe("detector de estafas en el chat", () => {
  it.each([
    ["Para reservar la habitación hazme un bizum de 300 € y te la guardo", "payment"],
    ["Paga la fianza por transferencia antes de verlo, estoy muy solicitado", "payment"],
    ["Ahora mismo estoy en el extranjero, te envío las llaves por mensajería", "off_platform"],
    ["Mira el piso aquí: https://alquiler-seguro.xyz/pago", "external_link"],
  ])("marca «%s» como %s", (text, risk) => {
    expect(detectRisk(text)).toBe(risk);
  });

  it.each([
    "La fianza es de dos meses y se devuelve al salir",
    "¿Te va bien el jueves a las 18:00 para ver la habitación?",
    "El alquiler se paga el día 5 de cada mes",
  ])("no marca mensajes normales: «%s»", (text) => {
    expect(detectRisk(text)).toBeNull();
  });
});
