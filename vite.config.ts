import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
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
});
