import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    // En desarrollo, /api lo atiende el servidor local (npm run dev:api).
    server: {
      proxy: { "/api": { target: "http://localhost:8787", changeOrigin: false } },
    },
    build: {
      // Separa las librerías grandes en chunks propios para cachearlas mejor
      // y no cargarlas hasta que hagan falta (Leaflet solo en el mapa).
      rollupOptions: {
        output: {
          manualChunks: {
            leaflet: ["leaflet", "leaflet.markercluster"],
            motion: ["framer-motion"],
            "react-vendor": ["react", "react-dom", "react-router-dom"],
            i18n: ["i18next", "react-i18next", "i18next-browser-languagedetector"],
          },
        },
      },
    },
  };
});
