import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  // Cargamos TODAS las variables de entorno (prefijo "") para poder aceptar
  // tanto los nombres propios de Vite (VITE_SUPABASE_URL) como los que inyecta
  // la integración Vercel ↔ Supabase, que vienen SIN el prefijo VITE_
  // (SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_PUBLISHABLE_KEY).
  //
  // Vite solo expone al navegador las variables VITE_*, así que aquí hacemos
  // de puente: si no existe la versión VITE_, usamos la de Supabase/Vercel.
  const env = loadEnv(mode, ".", "");

  const supabaseUrl = env.VITE_SUPABASE_URL || env.SUPABASE_URL || "";
  const supabasePublishable =
    env.VITE_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY || "";
  const supabaseAnon =
    env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || "";
  const vapidPublic =
    env.VITE_VAPID_PUBLIC_KEY || env.VAPID_PUBLIC_KEY || "";

  return {
    plugins: [react(), tailwindcss()],
    // Inyectamos los valores ya resueltos como constantes en el bundle. Estas
    // claves son públicas por diseño (las protege el RLS de Supabase), nunca
    // la clave de servicio ni la de Groq, que viven como secretos del servidor.
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(supabaseUrl),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(supabasePublishable),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(supabaseAnon),
      "import.meta.env.VITE_VAPID_PUBLIC_KEY": JSON.stringify(vapidPublic),
    },
    build: {
      // Separa las librerías grandes en chunks propios para cachearlas mejor
      // y no cargarlas hasta que hagan falta (Leaflet solo en el mapa).
      rollupOptions: {
        output: {
          manualChunks: {
            leaflet: ["leaflet", "leaflet.markercluster"],
            motion: ["framer-motion"],
            supabase: ["@supabase/supabase-js"],
            "react-vendor": ["react", "react-dom", "react-router-dom"],
            i18n: ["i18next", "react-i18next", "i18next-browser-languagedetector"],
          },
        },
      },
    },
  };
});
