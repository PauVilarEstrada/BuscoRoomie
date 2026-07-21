import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "leaflet.markercluster";
import { Search, SlidersHorizontal, X, Crosshair } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { photoUrl } from "../../services/profileService";
import { geocode } from "../../lib/geocode";
import { useThemeStore } from "../../stores/themeStore";
import ListingDetailModal from "../../components/match/ListingDetailModal";
import type { ProviderProfile, Photo } from "../../types/db";

/** Capas base según el tema: limpias, solo calles principales, muy legibles. */
const TILES = {
  light: {
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: '&copy; <a href="https://carto.com">CARTO</a> · &copy; OpenStreetMap',
  },
  dark: {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution: '&copy; <a href="https://carto.com">CARTO</a> · &copy; OpenStreetMap',
  },
};

interface MapRoom extends ProviderProfile {
  profiles: { id: string; name: string; photos: Photo[] } | null;
}

interface Filters {
  q: string;
  priceMin: number | "";
  priceMax: number | "";
  radiusKm: number; // 0 = sin radio
  deposit: "" | "0" | "1" | "2";
  billsIncluded: boolean;
  furnished: boolean;
  privateBath: boolean;
  elevator: boolean;
  ac: boolean;
  heating: boolean;
  terrace: boolean;
  dishwasher: boolean;
}

const DEFAULTS: Filters = {
  q: "", priceMin: "", priceMax: "", radiusKm: 0, deposit: "",
  billsIncluded: false, furnished: false, privateBath: false, elevator: false,
  ac: false, heating: false, terrace: false, dishwasher: false,
};

function distanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

/** Chincheta pequeña que marca el punto exacto del piso (sin precio). */
function pinIcon() {
  return L.divIcon({
    className: "",
    html: `<svg width="26" height="34" viewBox="0 0 26 34" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))">
      <path d="M13 0C6 0 .5 5.4.5 12.2.5 21 13 34 13 34s12.5-13 12.5-21.8C25.5 5.4 20 0 13 0Z" fill="#ec4899"/>
      <circle cx="13" cy="12" r="4.6" fill="#fff"/>
    </svg>`,
    iconSize: [26, 34],
    iconAnchor: [13, 34],   // la punta apunta al lugar exacto
    popupAnchor: [0, -30],
  });
}

// Ciudades grandes de España para saltar rápido
const CITIES: { name: string; c: [number, number] }[] = [
  { name: "Madrid", c: [40.4168, -3.7038] },
  { name: "Barcelona", c: [41.3874, 2.1686] },
  { name: "Valencia", c: [39.4699, -0.3763] },
  { name: "Sevilla", c: [37.3891, -5.9845] },
  { name: "Bilbao", c: [43.263, -2.935] },
  { name: "Málaga", c: [36.7213, -4.4214] },
  { name: "Granada", c: [37.1773, -3.5986] },
  { name: "Pamplona", c: [42.8125, -1.6458] },
  { name: "Zaragoza", c: [41.6488, -0.8891] },
];

// Universidades principales (capa opcional del mapa)
const UNIVERSITIES: { name: string; c: [number, number] }[] = [
  { name: "UCM (Madrid)", c: [40.4459, -3.7286] },
  { name: "UAM (Madrid)", c: [40.5445, -3.6969] },
  { name: "UB (Barcelona)", c: [41.3868, 2.1641] },
  { name: "UAB (Barcelona)", c: [41.5009, 2.1005] },
  { name: "UV (Valencia)", c: [39.4788, -0.3428] },
  { name: "US (Sevilla)", c: [37.3772, -5.9869] },
  { name: "EHU (Bilbao)", c: [43.3327, -2.9700] },
  { name: "UMA (Málaga)", c: [36.7167, -4.4776] },
  { name: "UGR (Granada)", c: [37.1841, -3.6069] },
  { name: "UNAV (Pamplona)", c: [42.7975, -1.6631] },
  { name: "Unizar (Zaragoza)", c: [41.6835, -0.8886] },
];

// ¿El punto está dentro del polígono? (ray casting)
function pointInPolygon(pt: [number, number], poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i];
    const [yj, xj] = poly[j];
    const intersect = yi > pt[0] !== yj > pt[0] &&
      pt[1] < ((xj - xi) * (pt[0] - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export default function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const polyRef = useRef<L.Polygon | null>(null);
  const uniRef = useRef<L.LayerGroup | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const drawingRef = useRef(false);
  const theme = useThemeStore((s) => s.theme);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [showUnis, setShowUnis] = useState(false);
  const [rooms, setRooms] = useState<MapRoom[]>([]);
  const [filters, setFilters] = useState<Filters>(DEFAULTS);
  const [center, setCenter] = useState<[number, number] | null>(null); // centro de búsqueda para el radio
  const [showFilters, setShowFilters] = useState(false);
  const [searching, setSearching] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [zone, setZone] = useState<[number, number][]>([]);
  const [nearUni, setNearUni] = useState<string>(""); // universidad seleccionada

  const setF = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters((f) => ({ ...f, [k]: v }));

  const jumpTo = (c: [number, number]) => {
    setCenter(c);
    mapRef.current?.flyTo(c, 12, { duration: 0.8 });
  };

  // Cargar habitaciones con coordenadas
  useEffect(() => {
    supabase
      .from("provider_profiles")
      .select("*, profiles(id, name, photos(*))")
      .eq("available", true)
      .not("lat", "is", null)
      .not("lng", "is", null)
      .then(({ data }) => setRooms((data as unknown as MapRoom[]) ?? []));
  }, []);

  // Inicializar mapa (España)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { center: [40.2, -3.7], zoom: 6, scrollWheelZoom: true });
    const t = TILES[theme === "dark" ? "dark" : "light"];
    tileRef.current = L.tileLayer(t.url, { attribution: t.attribution, maxZoom: 20 }).addTo(map);
    const cluster = L.markerClusterGroup();
    map.addLayer(cluster);
    mapRef.current = map;
    clusterRef.current = cluster;

    // Dibujar zona: cada clic añade un vértice al polígono
    map.on("click", (e: L.LeafletMouseEvent) => {
      if (!drawingRef.current) return;
      setZone((z) => [...z, [e.latlng.lat, e.latlng.lng]]);
    });

    // Auto-centrar en la ciudad del usuario si da permiso (sin bloquear)
    navigator.geolocation?.getCurrentPosition(
      (pos) => map.flyTo([pos.coords.latitude, pos.coords.longitude], 12, { duration: 1 }),
      () => {}, { timeout: 4000 }
    );

    return () => {
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
      circleRef.current = null;
      polyRef.current = null;
    };
  }, []);

  useEffect(() => { drawingRef.current = drawing; }, [drawing]);

  // Cambiar la capa base cuando el usuario cambia de tema (claro/oscuro)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) tileRef.current.remove();
    const t = TILES[theme === "dark" ? "dark" : "light"];
    tileRef.current = L.tileLayer(t.url, { attribution: t.attribution, maxZoom: 20 }).addTo(map);
    tileRef.current.setZIndex(0); // debajo de marcadores y polígonos
  }, [theme]);

  // Capa de universidades
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (uniRef.current) { uniRef.current.remove(); uniRef.current = null; }
    if (showUnis) {
      const layer = L.layerGroup();
      UNIVERSITIES.forEach((u) => {
        L.marker(u.c, { icon: L.divIcon({ className: "", html: `<div style="background:#6366f1;color:#fff;font-size:11px;font-weight:700;padding:3px 7px;border-radius:9999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.3)">🎓 ${u.name}</div>`, iconAnchor: [30, 10] }) }).addTo(layer);
      });
      layer.addTo(map);
      uniRef.current = layer;
    }
  }, [showUnis]);

  // Pintar el polígono de zona
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (polyRef.current) { polyRef.current.remove(); polyRef.current = null; }
    if (zone.length >= 2) {
      polyRef.current = L.polygon(zone, { color: "#ec4899", weight: 2, fillOpacity: 0.08 }).addTo(map);
    }
  }, [zone]);

  const passes = useMemo(
    () => (r: MapRoom) => {
      if (zone.length >= 3 && r.lat != null && r.lng != null && !pointInPolygon([r.lat, r.lng], zone)) return false;
      if (filters.priceMin !== "" && r.price < filters.priceMin) return false;
      if (filters.priceMax !== "" && r.price > filters.priceMax) return false;
      if (filters.deposit !== "" && r.deposit_months !== Number(filters.deposit)) return false;
      if (filters.billsIncluded && !r.bills_included) return false;
      if (filters.furnished && !r.room_furnished) return false;
      if (filters.privateBath && !r.room_has_bathroom) return false;
      if (filters.elevator && !r.has_elevator) return false;
      if (filters.ac && !r.has_ac) return false;
      if (filters.heating && !r.has_heating) return false;
      if (filters.terrace && !r.has_terrace) return false;
      if (filters.dishwasher && !r.has_dishwasher) return false;
      if (filters.radiusKm > 0 && center && r.lat != null && r.lng != null) {
        if (distanceKm(center, [r.lat, r.lng]) > filters.radiusKm) return false;
      }
      // Cerca de una universidad (radio de 3 km en línea recta)
      if (nearUni && r.lat != null && r.lng != null) {
        const u = UNIVERSITIES.find((x) => x.name === nearUni);
        if (u && distanceKm(u.c, [r.lat, r.lng]) > 3) return false;
      }
      return true;
    },
    [filters, center, zone, nearUni]
  );

  const results = useMemo(() => rooms.filter(passes), [rooms, passes]);

  // Pintar pines + círculo de radio
  useEffect(() => {
    const cluster = clusterRef.current;
    const map = mapRef.current;
    if (!cluster || !map) return;
    cluster.clearLayers();
    results.forEach((r) => {
      const flat = r.profiles?.photos?.find((p) => p.kind === "flat");
      const img = flat ? `<img src="${photoUrl(flat.storage_path)}" style="width:100%;height:96px;object-fit:cover;border-radius:8px;margin-bottom:6px"/>` : "";
      const marker = L.marker([r.lat as number, r.lng as number], { icon: pinIcon() });
      const pid = r.profiles?.id ?? r.profile_id;
      marker.bindPopup(
        `<div style="min-width:190px">${img}
          <strong>${r.profiles?.name ?? "Habitación"}</strong><br/>
          <span style="color:#71717a;font-size:12px">${r.flat_location}</span><br/>
          <strong style="color:#ec4899">${r.price} €/mes</strong>
          ${r.bills_included ? ' <span style="color:#71717a;font-size:12px">· gastos incluidos</span>' : ""}
          <button data-listing="${pid}" style="margin-top:8px;width:100%;background:#ec4899;color:#fff;border:none;
            border-radius:10px;padding:8px;font-weight:700;font-size:13px;cursor:pointer">Ver ficha completa</button>
        </div>`
      );
      // Puente Leaflet → React: al abrir el popup, escuchamos el botón
      marker.on("popupopen", (e) => {
        const btn = (e.popup.getElement() as HTMLElement | undefined)?.querySelector<HTMLButtonElement>("button[data-listing]");
        if (btn) btn.onclick = () => { setDetailId(btn.dataset.listing ?? null); map.closePopup(); };
      });
      cluster.addLayer(marker);
    });

    // Círculo de radio
    if (circleRef.current) { circleRef.current.remove(); circleRef.current = null; }
    if (filters.radiusKm > 0 && center) {
      circleRef.current = L.circle(center, {
        radius: filters.radiusKm * 1000,
        color: "#ec4899", fillColor: "#ec4899", fillOpacity: 0.08, weight: 1.5,
      }).addTo(map);
    }
  }, [results, filters.radiusKm, center]);

  // Buscar zona: geocodifica y centra el mapa
  async function search() {
    const q = filters.q.trim();
    if (!q) return;
    setSearching(true);
    try {
      const coords = await geocode(q);
      if (coords && mapRef.current) {
        setCenter([coords.lat, coords.lng]);
        mapRef.current.flyTo([coords.lat, coords.lng], filters.radiusKm > 0 ? 12 : 13, { duration: 0.8 });
        if (filters.radiusKm === 0) setF("radiusKm", 5); // activa radio por defecto al buscar
      }
    } finally {
      setSearching(false);
    }
  }

  function useMyLocation() {
    navigator.geolocation?.getCurrentPosition((pos) => {
      const c: [number, number] = [pos.coords.latitude, pos.coords.longitude];
      setCenter(c);
      mapRef.current?.flyTo(c, 12, { duration: 0.8 });
      if (filters.radiusKm === 0) setF("radiusKm", 5);
    });
  }

  const activeCount =
    (filters.priceMin !== "" ? 1 : 0) + (filters.priceMax !== "" ? 1 : 0) +
    (filters.deposit !== "" ? 1 : 0) + (filters.radiusKm > 0 ? 1 : 0) +
    [filters.billsIncluded, filters.furnished, filters.privateBath, filters.elevator,
     filters.ac, filters.heating, filters.terrace, filters.dishwasher].filter(Boolean).length;

  const chip = (on: boolean) =>
    `rounded-full border px-3 py-1.5 text-xs font-medium transition ${
      on ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
         : "border-zinc-300 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400"
    }`;

  return (
    <div className="flex h-[calc(100dvh-160px)] flex-col gap-3 md:h-[calc(100dvh-80px)]">
      {/* Buscador + botón filtros */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400" />
          <input
            value={filters.q}
            onChange={(e) => setF("q", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && search()}
            placeholder="Buscar ciudad o barrio (ej. Malasaña, Madrid)"
            className="w-full rounded-xl border border-zinc-300 bg-white py-2.5 pr-3 pl-9 text-sm outline-none focus:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900"
          />
        </div>
        <button onClick={search} disabled={searching}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500 text-white transition hover:bg-brand-600 disabled:opacity-50">
          {searching ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Search size={18} />}
        </button>
        <button onClick={useMyLocation} aria-label="Mi ubicación"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-zinc-300 text-zinc-500 transition hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
          <Crosshair size={18} />
        </button>
        <button onClick={() => setShowFilters((v) => !v)}
          className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition ${
            activeCount > 0 ? "border-brand-500 text-brand-500" : "border-zinc-300 text-zinc-500 dark:border-zinc-700"
          }`}>
          <SlidersHorizontal size={18} />
          {activeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-500 px-1 text-[9px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      {/* Ciudades grandes + dibujar zona */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CITIES.map((c) => (
          <button key={c.name} onClick={() => jumpTo(c.c)}
            className="shrink-0 rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:border-brand-400 hover:text-brand-500 dark:border-zinc-700 dark:text-zinc-400">
            {c.name}
          </button>
        ))}
        <span className="mx-1 h-4 w-px shrink-0 bg-zinc-200 dark:bg-zinc-700" />
        <button onClick={() => setShowUnis((v) => !v)}
          className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
            showUnis ? "border-indigo-400 bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400" : "border-zinc-300 text-zinc-500 dark:border-zinc-700"
          }`}>
          🎓 Universidades
        </button>
        {!drawing && zone.length === 0 && (
          <button onClick={() => { setDrawing(true); setZone([]); }}
            className="shrink-0 rounded-full border border-brand-300 px-3 py-1.5 text-xs font-semibold text-brand-500">
            ✏️ Dibujar mi zona
          </button>
        )}
        {drawing && (
          <>
            <button onClick={() => setDrawing(false)}
              className="shrink-0 rounded-full bg-brand-500 px-3 py-1.5 text-xs font-bold text-white">
              ✓ Listo ({zone.length} puntos)
            </button>
            <button onClick={() => setZone((z) => z.slice(0, -1))}
              className="shrink-0 rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-500 dark:border-zinc-700">
              Deshacer punto
            </button>
          </>
        )}
        {!drawing && zone.length > 0 && (
          <button onClick={() => setZone([])}
            className="shrink-0 rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-500 dark:border-zinc-700">
            Borrar zona
          </button>
        )}
      </div>
      {drawing && (
        <p className="text-xs text-brand-500">Toca el mapa para marcar los vértices de tu zona de búsqueda.</p>
      )}

      {/* Panel de filtros avanzados */}
      {showFilters && (
        <div className="max-h-[45vh] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold">Filtros</h2>
            <button onClick={() => { setFilters(DEFAULTS); setCenter(null); setNearUni(""); setZone([]); }}
              className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-500">
              <X size={13} /> Limpiar todo
            </button>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-2">
            <input type="number" placeholder="Precio mín. €" value={filters.priceMin}
              onChange={(e) => setF("priceMin", e.target.value === "" ? "" : Number(e.target.value))}
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900" />
            <input type="number" placeholder="Precio máx. €" value={filters.priceMax}
              onChange={(e) => setF("priceMax", e.target.value === "" ? "" : Number(e.target.value))}
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900" />
          </div>

          {/* Radio de zona */}
          <div className="mb-3">
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="font-medium">Radio de búsqueda</span>
              <span className="font-bold text-brand-500">
                {filters.radiusKm === 0 ? "Toda España" : `${filters.radiusKm} km`}
              </span>
            </div>
            <input type="range" min={0} max={50} step={1} value={filters.radiusKm}
              onChange={(e) => setF("radiusKm", Number(e.target.value))}
              className="w-full accent-brand-500" />
            {filters.radiusKm > 0 && !center && (
              <p className="mt-1 text-xs text-amber-500">Busca una zona o usa tu ubicación para fijar el centro.</p>
            )}
          </div>

          {/* Cerca de universidad */}
          <div className="mb-3">
            <span className="mb-1.5 block text-sm font-medium">🎓 Cerca de una universidad (3 km)</span>
            <select value={nearUni} onChange={(e) => { setNearUni(e.target.value); const u = UNIVERSITIES.find((x) => x.name === e.target.value); if (u) mapRef.current?.flyTo(u.c, 13, { duration: 0.8 }); }}
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900">
              <option value="">Cualquiera</option>
              {UNIVERSITIES.map((u) => <option key={u.name} value={u.name}>{u.name}</option>)}
            </select>
          </div>

          {/* Fianza */}
          <div className="mb-3">
            <span className="mb-1.5 block text-sm font-medium">Fianza</span>
            <div className="flex gap-1.5">
              {([["", "Cualquiera"], ["0", "Sin fianza"], ["1", "1 mes"], ["2", "2 meses"]] as const).map(([v, l]) => (
                <button key={v} onClick={() => setF("deposit", v)} className={chip(filters.deposit === v)}>{l}</button>
              ))}
            </div>
          </div>

          {/* Características */}
          <span className="mb-1.5 block text-sm font-medium">Características</span>
          <div className="flex flex-wrap gap-1.5">
            {([
              ["billsIncluded", "💡 Gastos incl."], ["furnished", "🛋️ Amueblada"],
              ["privateBath", "🚿 Baño propio"], ["elevator", "🛗 Ascensor"],
              ["ac", "❄️ A/C"], ["heating", "🔥 Calefacción"],
              ["terrace", "🌿 Terraza"], ["dishwasher", "🍽️ Lavavajillas"],
            ] as const).map(([k, l]) => (
              <button key={k} onClick={() => setF(k, !filters[k])} className={chip(filters[k] as boolean)}>{l}</button>
            ))}
          </div>
        </div>
      )}

      <span className="text-sm text-zinc-400">{results.length} habitaciones</span>
      <div ref={containerRef} className="z-0 flex-1 overflow-hidden rounded-2xl" />

      {/* Ficha completa del anuncio al pulsar un pin */}
      <ListingDetailModal profileId={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}
