import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ command }) => {
  // El build siempre es de producción (React y el runtime JSX), aunque NODE_ENV
  // venga de .env (development) o de la CI (test).
  if (command === "build") {
    process.env.NODE_ENV = "production";
    process.env.VITE_USER_NODE_ENV = "production";
  }
  return {
    plugins: [react(), tailwindcss()],
    // En desarrollo, /api lo atiende el servidor local (npm run dev:api).
    server: {
      proxy: {
        "/api": { target: "http://localhost:8787", changeOrigin: false },
        "/habitaciones": { target: "http://localhost:8787", rewrite: (p) => `/api/seo${p}` },
        "/robots.txt": { target: "http://localhost:8787", rewrite: () => "/api/seo/robots.txt" },
        "/s/": { target: "http://localhost:8787", rewrite: (p) => `/api/seo${p}` },
        "/sitemap.xml": { target: "http://localhost:8787", rewrite: () => "/api/seo/sitemap.xml" },
      },
    },
    build: {
      // Separa las librerías grandes en chunks propios para cachearlas mejor
      // y no cargarlas hasta que hagan falta (Leaflet solo en el mapa).
      rollupOptions: {
        output: {
          manualChunks: {
            leaflet: ["leaflet", "leaflet.markercluster"],
            motion: ["framer-motion"],
            "react-vendor": ["react", "react-dom", "react-dom/client", "scheduler", "react-router"],
          },
        },
      },
    },
  };
});
