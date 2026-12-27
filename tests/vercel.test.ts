import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { restorePath } from "../server/vercel";

const rewrites: { source: string; destination: string }[] = JSON.parse(readFileSync("vercel.json", "utf8")).rewrites;

describe("despliegue en Vercel", () => {
  it.each([
    ["https://x.test/api?__path=auth/me", "/api/auth/me"],
    ["https://x.test/api/auth/me?__path=auth/me", "/api/auth/me"],
    ["https://x.test/robots.txt?__path=seo/robots.txt", "/api/seo/robots.txt"],
    ["https://x.test/api/health", "/api/health"],
  ])("restaura la ruta original de %s", (url, path) => {
    expect(new URL(restorePath(new Request(url)).url).pathname).toBe(path);
  });

  it("conserva método, cabeceras, cuerpo y el resto de parámetros", async () => {
    const request = restorePath(
      new Request("https://x.test/api?__path=auth/login&lang=ca", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: '{"a":1}',
      }),
    );
    expect(request.method).toBe("POST");
    expect(request.headers.get("content-type")).toBe("application/json");
    expect(new URL(request.url).search).toBe("?lang=ca");
    expect(await request.text()).toBe('{"a":1}');
  });

  it("envía la API y las páginas SEO a la función antes del fallback de la SPA", () => {
    const api = rewrites.filter((r) => r.destination.startsWith("/api"));
    expect(api.every((r) => r.destination.startsWith("/api?__path="))).toBe(true);
    expect(api.some((r) => r.source === "/api/(.*)")).toBe(true);
    expect(rewrites.at(-1)?.destination).toBe("/index.html");
  });

  it("el código del servidor importa con extensión (ESM sin empaquetar)", () => {
    const missing = ["api", "server", "shared"].flatMap((root) =>
      readdirSync(root, { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".ts"))
        .flatMap((file) => {
          const code = readFileSync(`${root}/${file}`, "utf8");
          return [...code.matchAll(/(?:from\s+|import\(\s*)["'](\.{1,2}\/[^"']+)["']/g)]
            .filter((m) => !/\.(js|json)$/.test(m[1]))
            .map((m) => `${root}/${file}: ${m[1]}`);
        }),
    );
    expect(missing).toEqual([]);
  });
});
