/**
 * Universidades y campus de las ciudades de lanzamiento, con coordenadas
 * aproximadas del campus (±300 m). Se usan como destino para estimar el
 * trayecto y para las páginas públicas «habitaciones cerca de…».
 */
import type { Metro } from "./cities.js";

export interface University {
  /** Identificador estable para la URL: /habitaciones/barcelona/cerca-de/upf-ciutadella */
  id: string;
  short: string;
  name: string;
  campus: string;
  city: Metro["id"];
  lat: number;
  lng: number;
}

/* eslint-disable ts-patterns/no-magic-numbers -- coordenadas de los campus */
export const UNIVERSITIES: readonly University[] = [
  // Barcelona
  { id: "ub-plaza-universitat", short: "UB", name: "Universitat de Barcelona", campus: "Edificio Histórico (Pl. Universitat)", city: "barcelona", lat: 41.3866, lng: 2.164 },
  { id: "ub-diagonal", short: "UB", name: "Universitat de Barcelona", campus: "Campus Diagonal", city: "barcelona", lat: 41.3849, lng: 2.118 },
  { id: "upc-campus-nord", short: "UPC", name: "Universitat Politècnica de Catalunya", campus: "Campus Nord", city: "barcelona", lat: 41.3893, lng: 2.1134 },
  { id: "upf-ciutadella", short: "UPF", name: "Universitat Pompeu Fabra", campus: "Campus de la Ciutadella", city: "barcelona", lat: 41.3906, lng: 2.191 },
  { id: "upf-poblenou", short: "UPF", name: "Universitat Pompeu Fabra", campus: "Campus del Poblenou", city: "barcelona", lat: 41.4037, lng: 2.1945 },
  { id: "uab-bellaterra", short: "UAB", name: "Universitat Autònoma de Barcelona", campus: "Campus de Bellaterra", city: "barcelona", lat: 41.5021, lng: 2.1048 },
  { id: "esade-pedralbes", short: "ESADE", name: "ESADE", campus: "Campus Pedralbes", city: "barcelona", lat: 41.3913, lng: 2.1137 },
  // Madrid
  { id: "ucm-moncloa", short: "UCM", name: "Universidad Complutense de Madrid", campus: "Ciudad Universitaria (Moncloa)", city: "madrid", lat: 40.447, lng: -3.728 },
  { id: "upm-ciudad-universitaria", short: "UPM", name: "Universidad Politécnica de Madrid", campus: "Ciudad Universitaria", city: "madrid", lat: 40.448, lng: -3.719 },
  { id: "uam-cantoblanco", short: "UAM", name: "Universidad Autónoma de Madrid", campus: "Campus de Cantoblanco", city: "madrid", lat: 40.544, lng: -3.6965 },
  { id: "uc3m-getafe", short: "UC3M", name: "Universidad Carlos III de Madrid", campus: "Campus de Getafe", city: "madrid", lat: 40.3166, lng: -3.7262 },
  { id: "uc3m-leganes", short: "UC3M", name: "Universidad Carlos III de Madrid", campus: "Campus de Leganés", city: "madrid", lat: 40.3328, lng: -3.765 },
  { id: "urjc-vicalvaro", short: "URJC", name: "Universidad Rey Juan Carlos", campus: "Campus de Vicálvaro", city: "madrid", lat: 40.4048, lng: -3.606 },
  { id: "urjc-mostoles", short: "URJC", name: "Universidad Rey Juan Carlos", campus: "Campus de Móstoles", city: "madrid", lat: 40.3352, lng: -3.877 },
  { id: "comillas-icade", short: "Comillas", name: "Universidad Pontificia Comillas", campus: "ICADE (Alberto Aguilera)", city: "madrid", lat: 40.4296, lng: -3.7146 },
  { id: "ie-maria-de-molina", short: "IE", name: "IE University", campus: "Campus de María de Molina", city: "madrid", lat: 40.438, lng: -3.6835 },
  { id: "ceu-moncloa", short: "CEU", name: "Universidad CEU San Pablo", campus: "Campus de Moncloa", city: "madrid", lat: 40.4404, lng: -3.7183 },
  { id: "uah-alcala", short: "UAH", name: "Universidad de Alcalá", campus: "Campus Histórico", city: "madrid", lat: 40.482, lng: -3.3635 },
  // Valencia
  { id: "uv-blasco-ibanez", short: "UV", name: "Universitat de València", campus: "Campus de Blasco Ibáñez", city: "valencia", lat: 39.478, lng: -0.364 },
  { id: "uv-tarongers", short: "UV", name: "Universitat de València", campus: "Campus dels Tarongers", city: "valencia", lat: 39.4775, lng: -0.343 },
  { id: "uv-burjassot", short: "UV", name: "Universitat de València", campus: "Campus de Burjassot-Paterna", city: "valencia", lat: 39.51, lng: -0.422 },
  { id: "upv-vera", short: "UPV", name: "Universitat Politècnica de València", campus: "Campus de Vera", city: "valencia", lat: 39.4815, lng: -0.341 },
  { id: "ceu-cardenal-herrera", short: "CEU UCH", name: "Universidad CEU Cardenal Herrera", campus: "Campus de Alfara del Patriarca", city: "valencia", lat: 39.5435, lng: -0.391 },
  { id: "ucv-san-vicente", short: "UCV", name: "Universidad Católica de Valencia", campus: "Campus de Valencia-Centro", city: "valencia", lat: 39.4735, lng: -0.379 },
];
/* eslint-enable ts-patterns/no-magic-numbers */

export const universityLabel = (u: University) => `${u.short} · ${u.campus}`;

// ---------------------------------------------------------------------------
// Trayecto aproximado sin servicios externos
// ---------------------------------------------------------------------------

const EARTH_RADIUS_KM = 6371;
const HALF_TURN_DEG = 180;
const DEG = Math.PI / HALF_TURN_DEG;

const TWO = 2;
/** Las calles no son líneas rectas: la ruta real es ~35 % más larga que la distancia en línea recta. */
const CIRCUITY = 1.35;
const WALK_KMH = 4.8;
const BIKE_KMH = 14;
const BIKE_OVERHEAD_MIN = 3;
/** Transporte público: velocidad media puerta a puerta (incluye transbordos) + caminar y esperar. */
const TRANSIT_KMH = 19;
const TRANSIT_OVERHEAD_MIN = 9;
const MAX_WALK_KM = 3;
const ROUND_TO_MIN = 5;
const MIN_PER_HOUR = 60;

/** Distancia en línea recta (fórmula del haversine), en km. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat2 - lat1) * DEG;
  const dLng = (lng2 - lng1) * DEG;
  const h = Math.sin(dLat / TWO) ** TWO + Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(dLng / TWO) ** TWO;
  return TWO * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

const roundUp = (min: number) => Math.max(ROUND_TO_MIN, Math.ceil(min / ROUND_TO_MIN) * ROUND_TO_MIN);

export interface CommuteEstimate {
  km: number;
  walkMin: number | null;
  bikeMin: number;
  transitMin: number;
}

/** Estimación de minutos a pie, en bici y en transporte público entre dos puntos. */
export function estimateCommute(from: { lat: number; lng: number }, to: { lat: number; lng: number }): CommuteEstimate {
  const km = haversineKm(from.lat, from.lng, to.lat, to.lng) * CIRCUITY;
  return {
    km: Math.round(km * 10) / 10, // eslint-disable-line ts-patterns/no-magic-numbers -- un decimal
    walkMin: km <= MAX_WALK_KM ? roundUp((km / WALK_KMH) * MIN_PER_HOUR) : null,
    bikeMin: roundUp((km / BIKE_KMH) * MIN_PER_HOUR + BIKE_OVERHEAD_MIN),
    transitMin: roundUp((km / TRANSIT_KMH) * MIN_PER_HOUR + TRANSIT_OVERHEAD_MIN),
  };
}
