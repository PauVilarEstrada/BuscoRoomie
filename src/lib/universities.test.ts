/* eslint-disable ts-patterns/no-magic-numbers -- coordenadas y minutos esperados */
import { describe, expect, it } from "vitest";
import { estimateCommute, haversineKm, UNIVERSITIES } from "./universities";

describe("trayecto aproximado", () => {
  it("calcula la distancia en línea recta", () => {
    // Plaça Catalunya → Sagrada Família ≈ 2,3 km
    expect(haversineKm(41.387, 2.17, 41.4036, 2.1744)).toBeGreaterThan(1.7);
    expect(haversineKm(41.387, 2.17, 41.4036, 2.1744)).toBeLessThan(2.1);
  });

  it("da tiempos razonables y redondeados a 5 minutos", () => {
    const e = estimateCommute({ lat: 41.4036, lng: 2.1744 }, { lat: 41.3906, lng: 2.191 }); // Sagrada Família → UPF Ciutadella
    expect(e.transitMin % 5).toBe(0);
    expect(e.transitMin).toBeGreaterThanOrEqual(15);
    expect(e.transitMin).toBeLessThanOrEqual(25);
    expect(e.walkMin).not.toBeNull();
  });

  it("no propone ir andando a un campus lejano", () => {
    const uab = UNIVERSITIES.find((u) => u.id === "uab-bellaterra");
    expect(uab).toBeDefined();
    const e = estimateCommute({ lat: 41.387, lng: 2.17 }, { lat: uab?.lat ?? 0, lng: uab?.lng ?? 0 });
    expect(e.walkMin).toBeNull();
    expect(e.transitMin).toBeGreaterThan(40);
  });

  it("tiene identificadores únicos", () => {
    expect(new Set(UNIVERSITIES.map((u) => u.id)).size).toBe(UNIVERSITIES.length);
  });
});
