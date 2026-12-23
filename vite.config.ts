import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * URL pública del sitio para las etiquetas que exigen URL absoluta (Open Graph,
 * canonical, JSON-LD): VITE_SITE_URL, o el dominio de producción de Vercel.
 */
function siteUrl(): string {
  const explicit = process.env.VITE_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, ""); // eslint-disable-line ts-patterns/require-regex-example -- quita la barra final
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercel ? `https://${vercel}` : "";
}

/**
 * main.tsx espera al idioma antes de importar la app (los textos se calculan al
 * importar), así que el navegador no la descarga hasta entonces. Se precarga en
 * el HTML (sin ejecutarla) para quitar un viaje de red de la ruta crítica.
 * La fuente también se precarga para que esté lista en el primer pintado.
 */
function preloadApp(): Plugin {
  return {
    name: "preload-app-chunk",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const app = Object.values(ctx.bundle ?? {}).find((o) => o.type === "chunk" && o.isDynamicEntry && o.name === "App");
        const font = Object.keys(ctx.bundle ?? {}).find((f) => f.includes("inter-latin-wght-normal"));
        const links = [
          "",
          app ? `<link rel="modulepreload" crossorigin href="/${app.fileName}" />` : "",
        ].filter(Boolean);
        return html.replace("</head>", `    ${links.join("\n    ")}\n  </head>`);
      },
    },
  };
}

/** Paquete de node_modules → chunk propio. */
const VENDOR_CHUNKS: Record<string, string> = {
  react: "react-vendor",
  "react-dom": "react-vendor",
  "react-router": "react-vendor",
  scheduler: "react-vendor",
  "framer-motion": "motion",
  "motion-dom": "motion",
  "motion-utils": "motion",
  "lucide-react": "icons",
  leaflet: "leaflet",
  "leaflet.markercluster": "leaflet",
};

/** Páginas de entrada habituales (buscadores, enlaces compartidos) y el fichero que las define. */
const ENTRY_ROUTES: Record<string, string> = {
  "/": "/src/pages/Landing.tsx",
  "/auth/login": "/src/pages/auth/Login.tsx",
  "/auth/register": "/src/pages/auth/Register.tsx",
  "/contacto": "/src/pages/Contact.tsx",
  "/legal/notice": "/src/pages/legal/LegalPage.tsx",
  "/legal/privacy": "/src/pages/legal/LegalPage.tsx",
  "/legal/cookies": "/src/pages/legal/LegalPage.tsx",
  "/legal/terms": "/src/pages/legal/LegalPage.tsx",
  "/embajadores": "/src/pages/Ambassadors.tsx",
};

/**
 * Las páginas de la app se cargan con import() cuando el router ya ha arrancado,
 * un viaje de red después del idioma y de App. Para las rutas de entrada se
 * añade a theme-init.js (script externo, permitido por la CSP) una tabla
 * ruta → chunks y se precargan desde el primer instante, en paralelo.
 */
function preloadEntryRoutes(): Plugin {
  let snippet = "";
  let outDir = "dist";
  return {
    name: "preload-entry-routes",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    // theme-init.js está en public/ y se copia después del bundle: se completa al cerrar.
    closeBundle() {
      if (snippet) appendFileSync(join(outDir, "theme-init.js"), snippet);
    },
    generateBundle(_opts, bundle) {
      const chunks = Object.values(bundle).filter((o) => o.type === "chunk");
      const byFacade = new Map(chunks.map((c) => [c.facadeModuleId?.replace(process.cwd(), ""), c]));
      const withDeps = (file: string, seen = new Set<string>()): string[] => {
        if (seen.has(file)) return [];
        seen.add(file);
        const c = bundle[file];
        if (!c || c.type !== "chunk") return [];
        return [file, ...c.imports.flatMap((i) => withDeps(i, seen))];
      };
      // Lo que ya precarga index.html no se repite.
      const base = new Set(chunks.filter((c) => c.isEntry).flatMap((c) => withDeps(c.fileName)));
      const map = Object.fromEntries(
        Object.entries(ENTRY_ROUTES).flatMap(([route, source]) => {
          const chunk = byFacade.get(source);
          return chunk ? [[route, withDeps(chunk.fileName).filter((f) => !base.has(f)).map((f) => `/${f}`)]] : [];
        }),
      );
      snippet = `\n(function(){var m=${JSON.stringify(map)},l=m[location.pathname];if(l)l.forEach(function(h){var k=document.createElement("link");k.rel="modulepreload";k.href=h;document.head.appendChild(k)})})();\n`;
    },
  };
}

export default defineConfig(({ command }) => {
  // El build siempre es de producción (React y el runtime JSX), aunque NODE_ENV
  // venga de .env (development) o de la CI (test).
  if (command === "build") {
    process.env.NODE_ENV = "production";
    process.env.VITE_USER_NODE_ENV = "production";
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      { name: "site-url", transformIndexHtml: (html: string) => html.replaceAll("__SITE_URL__", siteUrl()) },
      preloadApp(),
      preloadEntryRoutes(),
    ],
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
          // En forma de función para que el runtime de JSX y los helpers de CommonJS queden con React:
          // si no, caen en "motion" y todas las páginas descargan la librería de animación.
          // Los iconos van juntos para no pedir decenas de ficheros diminutos.
          manualChunks(id: string) {
            if (id.includes("commonjsHelpers") || id.includes("preload-helper")) return "react-vendor";
            const pkg = id.split("node_modules/").pop()?.split("/")[0];
            if (!id.includes("node_modules/") || !pkg) return undefined;
            return VENDOR_CHUNKS[pkg];
          },
        },
      },
    },
  };
});
