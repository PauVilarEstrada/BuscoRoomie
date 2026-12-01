/**
 * Ciudades de lanzamiento: áreas metropolitanas de Barcelona, Madrid y
 * Valencia. Se usan en el registro, las zonas de búsqueda, el mapa y las
 * páginas públicas por ciudad y barrio (SEO).
 */

export interface Metro {
  id: "barcelona" | "madrid" | "valencia";
  name: string;
  center: [number, number];
  /** Barrios y distritos de la ciudad. */
  neighborhoods: string[];
  /** Municipios del área metropolitana. */
  towns: string[];
}

/* eslint-disable ts-patterns/no-magic-numbers -- coordenadas de los centros urbanos */
export const METROS: readonly Metro[] = [
  {
    id: "barcelona",
    name: "Barcelona",
    center: [41.3874, 2.1686],
    neighborhoods: [
      "Ciutat Vella", "El Raval", "Gòtic", "El Born", "La Barceloneta", "Eixample", "Sant Antoni", "Sagrada Família",
      "Fort Pienc", "Dreta de l'Eixample", "Esquerra de l'Eixample", "Sants", "Poble-sec", "Hostafrancs", "Les Corts",
      "Sarrià", "Sant Gervasi", "El Putxet", "Gràcia", "Vallcarca", "Camp d'en Grassot", "Horta", "Guinardó",
      "El Carmel", "Nou Barris", "Sant Andreu", "La Sagrera", "Sant Martí", "Poblenou", "El Clot", "Diagonal Mar",
      "La Verneda",
    ],
    towns: [
      "L'Hospitalet de Llobregat", "Badalona", "Sant Adrià de Besòs", "Santa Coloma de Gramenet", "Cornellà de Llobregat",
      "Esplugues de Llobregat", "Sant Joan Despí", "Sant Just Desvern", "Sant Feliu de Llobregat", "El Prat de Llobregat",
      "Sant Boi de Llobregat", "Viladecans", "Gavà", "Castelldefels", "Sant Cugat del Vallès", "Cerdanyola del Vallès",
      "Bellaterra", "Montcada i Reixac", "Ripollet", "Molins de Rei", "Sabadell", "Terrassa", "Mataró", "Granollers",
    ],
  },
  {
    id: "madrid",
    name: "Madrid",
    center: [40.4168, -3.7038],
    neighborhoods: [
      "Centro", "Sol", "Malasaña", "Chueca", "Lavapiés", "La Latina", "Huertas", "Arganzuela", "Delicias", "Retiro",
      "Salamanca", "Goya", "Chamartín", "Prosperidad", "Tetuán", "Cuatro Caminos", "Chamberí", "Argüelles", "Moncloa",
      "Ciudad Universitaria", "Aravaca", "Fuencarral", "Latina", "Carabanchel", "Usera", "Puente de Vallecas",
      "Moratalaz", "Ciudad Lineal", "Hortaleza", "Villaverde", "Vallecas", "Vicálvaro", "San Blas", "Barajas",
    ],
    towns: [
      "Alcalá de Henares", "Getafe", "Leganés", "Móstoles", "Alcorcón", "Fuenlabrada", "Parla", "Pozuelo de Alarcón",
      "Majadahonda", "Las Rozas", "Boadilla del Monte", "Villaviciosa de Odón", "Alcobendas", "San Sebastián de los Reyes",
      "Tres Cantos", "Colmenar Viejo", "Torrejón de Ardoz", "Coslada", "San Fernando de Henares", "Rivas-Vaciamadrid",
      "Arganda del Rey", "Collado Villalba",
    ],
  },
  {
    id: "valencia",
    name: "Valencia",
    center: [39.4699, -0.3763],
    neighborhoods: [
      "Ciutat Vella", "El Carmen", "Ruzafa", "L'Eixample", "Gran Vía", "Extramurs", "Campanar", "La Saïdia",
      "El Pla del Real", "Blasco Ibáñez", "Benimaclet", "Algirós", "Camins al Grau", "Poblats Marítims", "El Cabanyal",
      "La Malva-rosa", "Quatre Carreres", "Ciudad de las Artes", "Patraix", "Jesús", "L'Olivereta", "Benicalap",
      "Rascanya", "Orriols",
    ],
    towns: [
      "Burjassot", "Paterna", "Mislata", "Torrent", "Alboraia", "Godella", "Manises", "Xirivella", "Quart de Poblet",
      "Moncada", "Alfafar", "Catarroja", "Sedaví", "Tavernes Blanques", "Alaquàs", "Aldaia", "Picanya", "Sagunto",
    ],
  },
];
/* eslint-enable ts-patterns/no-magic-numbers */

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); // eslint-disable-line ts-patterns/require-regex-example -- quita tildes: "Gràcia" → "gracia"

/** Área de lanzamiento a la que pertenece un texto de ubicación ("Gràcia, Barcelona" → Barcelona). */
export function metroOf(location: string | null | undefined): Metro | null {
  if (!location) return null;
  const text = strip(location);
  return METROS.find((m) => text.includes(strip(m.name)) || [...m.neighborhoods, ...m.towns].some((a) => text.includes(strip(a)))) ?? null;
}

/** Sugerencias para el buscador de zona: "Gràcia, Barcelona", "Getafe, Madrid"… */
const DEFAULT_SUGGESTIONS = 8;
const MIN_QUERY = 2;

export function areaSuggestions(query: string, limit = DEFAULT_SUGGESTIONS): string[] {
  const q = strip(query);
  if (q.length < MIN_QUERY) return [];
  return METROS.flatMap((m) => [m.name, ...m.neighborhoods.map((n) => `${n}, ${m.name}`), ...m.towns.map((t) => `${t} (${m.name})`)])
    .filter((label) => strip(label).includes(q))
    .slice(0, limit);
}

/** Slug para URLs públicas: "Sant Gervasi" → "sant-gervasi". */
export function slugify(text: string): string {
  return strip(text).replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); // eslint-disable-line ts-patterns/require-regex-example -- "L'Hospitalet de Llobregat" → "l-hospitalet-de-llobregat"
}
